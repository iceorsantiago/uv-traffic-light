import { useEffect, useState } from "react";
import { Leaf, ShieldCheck, Wheat } from "lucide-react";
import { get, type AgroAdvice, type Current, type Meta } from "../api";
import { useCountUp } from "../hooks";
import { LIGHTS, LIGHT_ES } from "../uvmath";
import WhoBar from "./WhoBar";

export function TrafficLight({ uvi, level, size = "lg" }: { uvi: number; level: Current["level"]; size?: "lg" | "sm" }) {
  const shown = useCountUp(uvi, 1);
  return (
    <div className={`tl-card ${size} ${level.light}`} role="img"
      aria-label={`Índice UV ${uvi.toFixed(1)}. Semáforo ${LIGHT_ES[level.light]}. Nivel ${level.name}. ${LIGHTS[level.light].headline}`}>
      <div className="tl-lights" aria-hidden>
        {(["red", "yellow", "green"] as const).map((c) => <span key={c} className={`lamp ${c} ${level.light === c ? "on" : ""}`} />)}
      </div>
      <div className="tl-read">
        <div className="tl-uvi">{shown}</div>
        <div className="tl-sub">Índice UV</div>
        <div className="who-pill" style={{ background: level.hex, color: level.who_color === "yellow" ? "#1a1a1a" : "#fff" }}>{level.name}</div>
        <div className={`tl-word ${level.light}`}>{LIGHT_ES[level.light]}</div>
        <div className="tl-headline">{LIGHTS[level.light].headline}</div>
      </div>
      <WhoBar uvi={uvi} />
    </div>
  );
}

interface Props { current: Current; meta: Meta | null; skin: number | null; crop: string | null; stage: string | null; onSkin: (n: number) => void }

export default function Today({ current, meta, skin, crop, stage, onSkin }: Props) {
  const [agro, setAgro] = useState<AgroAdvice | null>(null);
  const [mode, setMode] = useState<"health" | "agro">("health");

  useEffect(() => {
    if (!crop || !stage) { setAgro(null); return; }
    get<AgroAdvice>(`/api/advice?crop=${crop}&stage=${stage}`).then((r) => setAgro(r.data)).catch(() => setAgro(null));
  }, [crop, stage, current.uvi]);

  return (
    <div className="today">
      <TrafficLight uvi={current.uvi} level={current.level} />

      <div className="panel">
        <div className="seg" role="tablist" aria-label="Tipo de recomendación">
          <button role="tab" aria-selected={mode === "health"} className={mode === "health" ? "active" : ""} onClick={() => setMode("health")}>
            <ShieldCheck size={17} aria-hidden /> Salud personal
          </button>
          <button role="tab" aria-selected={mode === "agro"} className={mode === "agro" ? "active" : ""} onClick={() => setMode("agro")}>
            <Wheat size={17} aria-hidden /> Agricultura
          </button>
        </div>

        {mode === "health" ? (
          <div key="health" className="swap">
            <h3>¿Qué hago ahora?</h3>
            <p className="lead">{current.health_advice}</p>
            <h4>Tiempo hasta quemadura <small>piel sin protección · toque su tipo</small></h4>
            <ul className="burn">
              {current.exposure.map((e) => {
                const pct = e.minutes === null ? 100 : Math.min(100, Math.max(6, (e.minutes / 90) * 100));
                return (
                  <li key={e.type}>
                    <button className={skin === e.type ? "mine" : ""} onClick={() => onSkin(e.type)} aria-pressed={skin === e.type}
                      aria-label={`Piel tipo ${e.type}: ${e.minutes === null ? "sin riesgo" : e.minutes + " minutos"}`}>
                      <span className="b-type">Tipo {e.type}</span>
                      <span className="b-track"><i style={{ width: `${pct}%` }} className={e.minutes === null ? "safe" : e.minutes < 15 ? "danger" : e.minutes < 40 ? "warn" : "ok"} /></span>
                      <span className="b-min">{e.minutes === null ? "sin riesgo" : `${e.minutes} min`}</span>
                      <span className="b-desc">{meta?.skin_types[e.type] ?? e.description}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="note">Estimación educativa (escala Fitzpatrick y fórmula OMS), no consejo médico.</p>
          </div>
        ) : (
          <div key="agro" className="swap">
            <h3><Leaf size={20} aria-hidden /> Recomendación agrícola</h3>
            {agro ? (
              <>
                <p className="lead">{agro.advice}</p>
                {agro.crop_note && <p>{agro.crop_note}</p>}
                <p className="muted">{agro.crop} · {agro.stage}</p>
                <p className="note">
                  Regla orientativa (evidencia: {agro.evidence}{agro.review_status ? ` · revisión: ${agro.review_status}` : ""}). Basada en: {agro.references.join(" | ")}.
                  Debe validarse con un agrónomo antes de uso productivo.
                </p>
              </>
            ) : (
              <p className="lead soft">Elija su cultivo y etapa en «Mi perfil» para ver recomendaciones específicas.</p>
            )}
          </div>
        )}

        <div className="chips">
          <span className="chip">{current.source} · {current.elevation_m ?? "?"} m</span>
          <span className="chip">{current.time.replace("T", " ")} hora local</span>
          {current.stale && <span className="chip warn">dato no actualizado</span>}
          {current.correction === "clear_sky" && <span className="chip">modelo {current.uvi_model ?? "?"} ajustado con cielo despejado</span>}
          {current.validated === false && <span className="chip warn">sin validar con medidor local</span>}
        </div>
      </div>
    </div>
  );
}
