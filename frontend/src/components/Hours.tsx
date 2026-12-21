import { useMemo, useState, useSyncExternalStore } from "react";
import type { Forecast } from "../api";
import { LIGHT_ES, LIGHT_HEX, classify, minutesToBurn } from "../uvmath";

const useNarrow = () => useSyncExternalStore(
  (cb) => { const mq = window.matchMedia("(max-width: 640px)"); mq.addEventListener("change", cb); return () => mq.removeEventListener("change", cb); },
  () => window.matchMedia("(max-width: 640px)").matches,
  () => false,
);
// On phones the viewBox is about as wide as the screen, so 11-unit text stays ~11 px and the bars stay tall (H-05).
const DIMS = { wide: { W: 640, H: 250, PL: 34, PR: 10, PT: 14, PB: 28 }, narrow: { W: 340, H: 300, PL: 26, PR: 6, PT: 16, PB: 30 } };

export default function Hours({ forecast, nowHour, skin }: { forecast: Forecast; nowHour: number; skin: number | null }) {
  const hours = useMemo(() => forecast.hours.filter((h) => { const x = Number(h.time.slice(11, 13)); return x >= 5 && x <= 19; }), [forecast]);
  const narrow = useNarrow();
  const { W, H, PL, PR, PT, PB } = narrow ? DIMS.narrow : DIMS.wide;
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(12, ...hours.map((h) => h.uvi_clear_sky), ...hours.map((h) => h.uvi));
  const bw = (W - PL - PR) / hours.length;
  const y = (v: number) => H - PB - (v / max) * (H - PB - PT);
  const pick = Math.min(Math.max(sel ?? hours.findIndex((h) => Number(h.time.slice(11, 13)) === nowHour), 0), hours.length - 1);
  const cur = hours[pick];
  const curLvl = cur ? classify(cur.uvi) : null;
  const burnSkin = skin ?? 3;
  const burn = cur ? minutesToBurn(cur.uvi, burnSkin) : null;

  const upcoming = forecast.windows.filter((w) => Number(w.end.slice(0, 2)) > nowHour);
  const best = upcoming.filter((w) => w.light === "green");
  const sunIsOver = upcoming.length === 0;

  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setSel(Math.min(hours.length - 1, Math.max(0, Math.floor((px - PL) / bw))));
  };

  return (
    <div className="hours">
      <div className="panel chart-panel">
        <div className="chart-head">
          <div>
            <h3>UV por hora</h3>
            <p className="muted">Pase el cursor o el dedo sobre las barras</p>
          </div>
          {cur && curLvl && (
            <div className="readout" aria-live="polite">
              <span className="r-hour">{cur.time.slice(11, 16)}</span>
              <span className="r-uvi">UV {cur.uvi.toFixed(1)}</span>
              <span className={`r-light ${curLvl.light}`}>{LIGHT_ES[curLvl.light]}</span>
              <span className="r-burn">{burn === null ? "sin riesgo de quemadura" : `${burn} min a quemarse · piel ${burnSkin}`}</span>
            </div>
          )}
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="chart" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setSel(null)}
          role="img" aria-label={`Gráfico de UV por hora. Máximo ${Math.max(...hours.map((h) => h.uvi)).toFixed(1)}.`}>
          {[3, 6, 8, 11].map((t) => (
            <g key={t}>
              <line x1={PL} x2={W - PR} y1={y(t)} y2={y(t)} className="grid" />
              <text x={PL - 6} y={y(t) + 4} textAnchor="end" className="tick">{t}</text>
            </g>
          ))}
          {hours.map((h, i) => {
            const hr = Number(h.time.slice(11, 13));
            const x = PL + i * bw;
            const light = classify(h.uvi).light;
            const active = i === pick;
            return (
              <g key={h.time}>
                <rect x={x + 2} y={y(h.uvi_clear_sky)} width={bw - 4} height={Math.max(0, H - PB - y(h.uvi_clear_sky))} rx="5" className="bar-clear" />
                <rect x={x + 2} y={y(h.uvi)} width={bw - 4} height={Math.max(2, H - PB - y(h.uvi))} rx="5" fill={LIGHT_HEX[light]}
                  className={`bar ${active ? "active" : ""}`} style={{ opacity: hr < nowHour ? 0.45 : 1, animationDelay: `${i * 35}ms` }} />
                <text x={x + bw / 2} y={H - 8} textAnchor="middle" className={`tick ${active ? "tick-on" : ""}`}>{hr}</text>
                {hr === nowHour && <path d={`M${x + bw / 2 - 6} ${PT - 8} h12 l-6 8 z`} className="now-mark" />}
              </g>
            );
          })}
        </svg>
        <p className="note">Barras de color: UV previsto con nubosidad. Barras claras: cielo despejado. Marcador: hora actual.</p>
      </div>

      <div className="panel">
        <h3>Para trabajar al aire libre</h3>
        {best.length ? (
          <ul className="wins">
            {best.map((w) => <li key={w.start}><i className="dot green" /> <b>{w.start}–{w.end}</b> <span className="muted">UV máx. {Number(w.peak_uvi).toFixed(1)}</span></li>)}
          </ul>
        ) : sunIsOver ? (
          <p className="lead soft">El sol de hoy ya terminó. Mañana vuelva a revisar las mejores horas.</p>
        ) : (
          <p className="lead soft">No quedan horas verdes hoy: use protección completa.</p>
        )}

        <h4>Todas las franjas</h4>
        <div className="daybar" role="img" aria-label="Franjas del día por color">
          {forecast.windows.map((w) => {
            const a = Number(w.start.slice(0, 2)), b = Number(w.end.slice(0, 2));
            return <span key={w.start + w.light} className={w.light} style={{ left: `${((a - 5) / 15) * 100}%`, width: `${((b - a) / 15) * 100}%` }} title={`${w.start}–${w.end} ${LIGHT_ES[w.light]}`} />;
          })}
          <i className="daybar-now" style={{ left: `${Math.min(100, Math.max(0, ((nowHour - 5) / 15) * 100))}%` }} />
        </div>
        <ul className="wins">
          {forecast.windows.map((w) => (
            <li key={w.start + w.light}><i className={`dot ${w.light}`} /> {w.start}–{w.end}: <b>{LIGHT_ES[w.light]}</b> <span className="muted">UV máx. {Number(w.peak_uvi).toFixed(1)}</span></li>
          ))}
        </ul>
      </div>
    </div>
  );
}
