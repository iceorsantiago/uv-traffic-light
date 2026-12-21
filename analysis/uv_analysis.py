"""Geographic/historical UV study for Yachay Tech / Urcuqui (rubric: data rigor, RF-03, RNF-04).

Sources (both public and citable):
  * Open-Meteo Historical Forecast API  - hourly UV index at the campus point.
  * NASA POWER daily API (ALLSKY_SFC_UV_INDEX) - ~1 degree satellite/reanalysis product.

Outputs go to analysis/output/. Raw downloads are cached in analysis/data/ (git-ignored).
Run:  python analysis/uv_analysis.py [--start 2023-01-01 --end 2025-12-31]
"""
import argparse
import json
import sys
import time
from datetime import timedelta
from pathlib import Path

import httpx
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import pandas as pd  # noqa: E402

LAT, LON = 0.4167, -78.2  # keep identical to backend default settings
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "backend"))
from app.domain.classification import classify  # noqa: E402  (single source of truth for thresholds: D-01)
from app.domain.clearsky import clear_sky_uvi  # noqa: E402  (same physical model the backend uses)
DATA, OUT = HERE / "data", HERE / "output"
LIGHT_COLORS = {"green": "#299501", "yellow": "#F7B500", "red": "#D90011"}


def get_json(url: str, params: dict, tries: int = 4) -> dict:
    for i in range(tries):
        try:
            r = httpx.get(url, params=params, timeout=90)
            r.raise_for_status()
            return r.json()
        except httpx.HTTPError:
            if i == tries - 1:
                raise
            time.sleep(3 * (i + 1))
    raise RuntimeError("unreachable")


def load_open_meteo(start: str, end: str) -> pd.DataFrame:
    f = DATA / f"open_meteo_{start}_{end}.csv"
    if f.exists():
        return pd.read_csv(f, parse_dates=["time"])
    d = get_json("https://historical-forecast-api.open-meteo.com/v1/forecast", {
        "latitude": LAT, "longitude": LON, "start_date": start, "end_date": end,
        "hourly": "uv_index,uv_index_clear_sky,cloud_cover", "timezone": "America/Guayaquil",
    })
    df = pd.DataFrame(d["hourly"])
    df["time"] = pd.to_datetime(df["time"])
    df.attrs["elevation"] = d.get("elevation")
    df.to_csv(f, index=False)
    (DATA / "open_meteo_meta.json").write_text(json.dumps({"elevation_m": d.get("elevation"),
                                                          "grid_lat": d.get("latitude"), "grid_lon": d.get("longitude")}))
    return df


def load_nasa(start: str, end: str) -> pd.DataFrame:
    f = DATA / f"nasa_power_{start}_{end}.csv"
    if f.exists():
        return pd.read_csv(f, parse_dates=["date"])
    d = get_json("https://power.larc.nasa.gov/api/temporal/daily/point", {
        "parameters": "ALLSKY_SFC_UV_INDEX", "community": "AG", "longitude": LON, "latitude": LAT,
        "start": start.replace("-", ""), "end": end.replace("-", ""), "format": "JSON",
    })
    series = d["properties"]["parameter"]["ALLSKY_SFC_UV_INDEX"]
    df = pd.DataFrame({"date": pd.to_datetime(list(series), format="%Y%m%d"), "nasa_uvi": list(series.values())})
    df = df[df["nasa_uvi"] > -900]  # -999 is NASA's fill value
    df.to_csv(f, index=False)
    (DATA / "nasa_meta.json").write_text(json.dumps({"grid_elevation_m": d["geometry"]["coordinates"][2]}))
    return df


def classify_light(v: float) -> str:
    """Same thresholds as the app (red from UVI 6), taken from the backend instead of being copied here."""
    return classify(v).light


def scenario(hourly: "pd.DataFrame", col: str) -> dict:
    """Light statistics for one hourly UV series (raw model or the corrected series the app serves)."""
    day = hourly[hourly[col] >= 0.5]  # daylight hours
    day = day.assign(light=day[col].map(classify_light))
    daily_max = hourly.groupby("date")[col].max()
    reds = day[day["light"] == "red"]
    return {
        "pct_days_reach_red": round(float((daily_max >= 6).mean() * 100), 1),
        "pct_days_reach_very_high_or_more": round(float((daily_max >= 8).mean() * 100), 1),
        "pct_days_reach_extreme": round(float((daily_max >= 11).mean() * 100), 1),
        "daily_max_mean": round(float(daily_max.mean()), 2),
        "daily_max_max": round(float(daily_max.max()), 2),
        "daylight_hours_by_light_pct": {k: round(float(v) * 100, 1) for k, v in day["light"].value_counts(normalize=True).items()},
        "red_hours_distribution": {int(h): int(n) for h, n in reds.groupby("hour").size().items()},
        "red_window_p10_p90_hour": [int(reds["hour"].quantile(.1)), int(reds["hour"].quantile(.9))] if len(reds) else None,
    }


def main(start: str, end: str) -> None:
    DATA.mkdir(exist_ok=True)
    OUT.mkdir(exist_ok=True)
    om, nasa = load_open_meteo(start, end), load_nasa(start, end)
    om = om.dropna(subset=["uv_index"])
    om["date"] = om["time"].dt.normalize()
    om["hour"] = om["time"].dt.hour
    om["month"] = om["time"].dt.month

    # Physical clear-sky ceiling and the corrected series (same rule as backend OpenMeteoProvider._correct_hour:
    # max(model, physical clear-sky x the model's own cloud ratio)). This is what the app shows in production.
    elev = float(json.loads((DATA / "open_meteo_meta.json").read_text())["elevation_m"]) if (DATA / "open_meteo_meta.json").exists() else 2297.0
    utc = (om["time"] + timedelta(hours=5)).dt.tz_localize("UTC")  # Ecuador is UTC-5 all year
    om["phys_clear"] = [clear_sky_uvi(LAT, LON, t.to_pydatetime(), elev) for t in utc]
    ratio = (om["uv_index"] / om["uv_index_clear_sky"]).clip(upper=1.0).where(om["uv_index_clear_sky"] > 0.05, 1.0)
    om["uv_corrected"] = (om["phys_clear"] * ratio).combine(om["uv_index"], max)

    daily = om.groupby("date").agg(om_max=("uv_index", "max"), clear_max=("uv_index_clear_sky", "max"),
                                   cloud=("cloud_cover", "mean")).reset_index()
    day = om[om["uv_corrected"] >= 0.5]  # daylight hours of the series the app serves (used by the figures)
    day = day.assign(light=day["uv_corrected"].map(classify_light))

    res: dict = {"period": [start, end], "days": int(len(daily))}
    res["daily_max"] = {k: round(float(v), 2) for k, v in daily["om_max"].describe().items()}
    res["thresholds"] = {"green_below": 3, "red_from": 6, "note": "red from UVI 6 (WHO high), decision D-01"}
    # Two scenarios: the raw Open-Meteo model, and the physically corrected series that the app serves.
    res["scenario_raw_model"] = scenario(om, "uv_index")
    res["scenario_corrected_as_served"] = scenario(om, "uv_corrected")
    # Kept for older readers of this file: now computed with the NEW thresholds on the corrected series.
    res["pct_days_reach_red"] = res["scenario_corrected_as_served"]["pct_days_reach_red"]
    res["daylight_hours_by_light_pct"] = res["scenario_corrected_as_served"]["daylight_hours_by_light_pct"]
    res["red_hours_distribution"] = res["scenario_corrected_as_served"]["red_hours_distribution"]
    res["red_window_p10_p90_hour"] = res["scenario_corrected_as_served"]["red_window_p10_p90_hour"]
    monthly = daily.assign(month=daily["date"].dt.month).groupby("month")["om_max"].agg(["mean", "min", "max"]).round(2)
    res["monthly_daily_max"] = monthly.to_dict("index")
    res["cloud_effect_mean_pct_reduction"] = round(float((1 - daily["om_max"].sum() / daily["clear_max"].sum()) * 100), 1)

    # Physical check: is the model's clear-sky ceiling plausible for 0.4 N / ~2300 m?
    dphys = om.groupby("date")["phys_clear"].max()
    res["physical_check"] = {
        "elevation_m": elev, "ozone_du": 260, "altitude_gain_per_km": 0.06,
        "model_clear_sky_max": round(float(om["uv_index_clear_sky"].max()), 2),
        "physical_clear_sky_max": round(float(om["phys_clear"].max()), 2),
        "physical_clear_sky_daily_max_mean": round(float(dphys.mean()), 2),
        "pct_days_physical_ceiling_ge_11": round(float((dphys >= 11).mean() * 100), 1),
        "model_over_physical_clear_ratio_at_noon_mean": round(float(
            (daily["clear_max"].values / dphys.reindex(daily["date"]).values).mean()), 2),
        "reference_ground_records": "Parra et al. 2019 (Quito 2010-2014): UVI > 11 on 40-76 % of days per month",
    }

    # Cross-validation: Open-Meteo vs NASA POWER (different products: do not expect equality).
    cv = daily.merge(nasa, on="date")
    res["crossval"] = {
        "n_days": int(len(cv)),
        "pearson_daily_max_vs_nasa": round(float(cv["om_max"].corr(cv["nasa_uvi"])), 3),
        "spearman_daily_max_vs_nasa": round(float(cv["om_max"].rank().corr(cv["nasa_uvi"].rank())), 3),
        "mean_om_daily_max": round(float(cv["om_max"].mean()), 2),
        "mean_nasa": round(float(cv["nasa_uvi"].mean()), 2),
        "ratio_om_over_nasa": round(float(cv["om_max"].mean() / cv["nasa_uvi"].mean()), 2),
    }
    for name in ("open_meteo_meta.json", "nasa_meta.json"):
        p = DATA / name
        if p.exists():
            res[name.replace(".json", "")] = json.loads(p.read_text())
    (OUT / "results.json").write_text(json.dumps(res, indent=2, ensure_ascii=False))
    monthly.to_csv(OUT / "monthly_daily_max.csv")
    cv.to_csv(OUT / "crossval_daily.csv", index=False)

    # Figure 1: hour x month mean UV heatmap
    heat = om.pivot_table(index="hour", columns="month", values="uv_index", aggfunc="mean")
    fig, ax = plt.subplots(figsize=(7, 4))
    im = ax.imshow(heat.values, aspect="auto", origin="lower", cmap="YlOrRd", vmin=0, vmax=10)
    ax.set_xticks(range(12), [str(m) for m in range(1, 13)]); ax.set_yticks(range(0, 24, 3))
    ax.set_xlabel("Mes"); ax.set_ylabel("Hora local"); ax.set_title("UV medio por hora y mes (campus Yachay Tech)")
    fig.colorbar(im, label="Índice UV"); fig.tight_layout(); fig.savefig(OUT / "fig_heatmap_hour_month.png", dpi=200); plt.close(fig)

    # Figure 2: share of daylight hours by traffic light, per hour of day
    share = day.groupby(["hour", "light"]).size().unstack(fill_value=0)
    share = share.div(share.sum(axis=1), axis=0).reindex(columns=["green", "yellow", "red"], fill_value=0)
    fig, ax = plt.subplots(figsize=(7, 3.6))
    share.plot(kind="bar", stacked=True, ax=ax, color=[LIGHT_COLORS[c] for c in share.columns], width=0.85)
    ax.set_xlabel("Hora local"); ax.set_ylabel("Proporción de días"); ax.set_title("Semáforo UV por hora del día")
    ax.legend(["Verde", "Amarillo", "Rojo"], ncol=3, loc="upper center", bbox_to_anchor=(0.5, -0.25))
    fig.tight_layout(); fig.savefig(OUT / "fig_light_by_hour.png", dpi=200); plt.close(fig)

    # Figure 3: cross-validation scatter
    fig, ax = plt.subplots(figsize=(4.6, 4.2))
    ax.scatter(cv["nasa_uvi"], cv["om_max"], s=6, alpha=0.4)
    ax.set_xlabel("NASA POWER ALLSKY_SFC_UV_INDEX (diario)"); ax.set_ylabel("Open-Meteo UV máximo diario")
    ax.set_title(f"Validación cruzada (r = {res['crossval']['pearson_daily_max_vs_nasa']})")
    fig.tight_layout(); fig.savefig(OUT / "fig_crossval.png", dpi=200); plt.close(fig)

    print(json.dumps(res, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--start", default="2023-01-01")
    ap.add_argument("--end", default="2025-12-31")
    a = ap.parse_args()
    main(a.start, a.end)
