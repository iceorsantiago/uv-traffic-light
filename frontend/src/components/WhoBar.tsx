import { LEVELS, classify } from "../uvmath";

const RANGES = ["0–2", "3–5", "6–7", "8–10", "11+"];

/**
 * The 5-level WHO bar shown under the 3-colour headline (D-02): the headline keeps the semaforo simple (RF-02),
 * the bar keeps the recognised scale visible (RF-01). Colour is never the only signal: names and ranges are text.
 */
export default function WhoBar({ uvi, compact = false }: { uvi: number; compact?: boolean }) {
  const lvl = classify(uvi);
  const idx = LEVELS.findIndex((l) => l.key === lvl.key);
  return (
    <div className={`whobar ${compact ? "compact" : ""}`} role="img" aria-label={`Escala OMS: nivel ${lvl.name}, índice ${uvi.toFixed(1)}`}>
      <div className="whobar-track" aria-hidden>
        {LEVELS.map((l, i) => <span key={l.key} className={i === idx ? "on" : ""} style={{ background: l.hex }} />)}
        <i className="whobar-mark" style={{ left: `${(idx + 0.5) * 20}%` }} />
      </div>
      <div className="whobar-labels" aria-hidden>
        {LEVELS.map((l, i) => (
          <span key={l.key} className={i === idx ? "on" : ""}>
            {l.name}{!compact && <small>{RANGES[i]}</small>}
          </span>
        ))}
      </div>
    </div>
  );
}
