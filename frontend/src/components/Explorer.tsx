import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import Sun from "../art/Sun";
import { LIGHT_ES, classify, healthAdvice, minutesToBurn } from "../uvmath";

const PRESETS = [
  { label: "Amanecer", uvi: 1.5 },
  { label: "Media mañana", uvi: 5 },
  { label: "Mediodía hoy", uvi: 9.7 },
  { label: "Pico extremo", uvi: 12.5 },
];

const SKINS = [1, 2, 3, 4, 5, 6];

/** "What if the UV were...?" Everything here is a simulation computed in the browser, labelled as such. */
export default function Explorer({ liveUvi, skin }: { liveUvi: number | null; skin: number | null }) {
  const [uvi, setUvi] = useState(liveUvi ?? 6);
  const touched = useRef(false);
  // Follow the live reading until the user takes control of the slider (data may arrive after mount).
  useEffect(() => { if (!touched.current && liveUvi !== null) setUvi(liveUvi); }, [liveUvi]);
  const set = (v: number) => { touched.current = true; setUvi(v); };
  const lvl = classify(uvi);
  const mySkin = skin ?? 3;
  const pct = (uvi / 14) * 100;

  return (
    <div className="explorer panel">
      <div className="ex-stage">
        <div className={`ex-sun ${lvl.light}`}><Sun uvi={uvi} light={lvl.light} size={170} /></div>
        <div className="ex-read">
          <div className="ex-uvi">{uvi.toFixed(1)}</div>
          <div className="who-pill" style={{ background: lvl.hex, color: lvl.light === "yellow" && lvl.key === "moderate" ? "#1a1a1a" : "#fff" }}>{lvl.name}</div>
          <div className={`tl-word ${lvl.light}`}>{LIGHT_ES[lvl.light]}</div>
        </div>
      </div>

      <div className="ex-control">
        <label htmlFor="uvr">Mueva el sol: ¿y si el índice UV fuera…?</label>
        <input id="uvr" type="range" min={0} max={14} step={0.1} value={uvi} onChange={(e) => set(Number(e.target.value))}
          className="range" style={{ ["--p" as string]: `${pct}%` }} aria-valuetext={`UV ${uvi.toFixed(1)}, ${LIGHT_ES[lvl.light]}`} />
        <div className="range-scale" aria-hidden><span>0</span><span>3</span><span>6</span><span>8</span><span>11</span><span>14</span></div>
        <div className="chips">
          {PRESETS.map((p) => <button key={p.label} className={`chip btn-chip ${Math.abs(uvi - p.uvi) < 0.05 ? "on" : ""}`} onClick={() => set(p.uvi)}>{p.label} · {p.uvi}</button>)}
          {liveUvi !== null && <button className="chip btn-chip" onClick={() => { touched.current = false; setUvi(liveUvi); }}><RotateCcw size={14} aria-hidden /> UV real ahora</button>}
        </div>
      </div>

      <div className="ex-out">
        <div>
          <h4>Qué recomienda la OMS</h4>
          <p className="lead">{healthAdvice(uvi)}</p>
        </div>
        <div>
          <h4>Minutos hasta quemarse</h4>
          <div className="skins">
            {SKINS.map((s) => {
              const m = minutesToBurn(uvi, s);
              return (
                <div key={s} className={`skin ${s === mySkin ? "mine" : ""}`}>
                  <span className="s-t">Tipo {s}</span>
                  <strong>{m === null ? "—" : m}</strong>
                  <span className="s-u">{m === null ? "sin riesgo" : "min"}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <p className="note">Simulación educativa calculada en su dispositivo: no es una lectura real ni un consejo médico.</p>
    </div>
  );
}
