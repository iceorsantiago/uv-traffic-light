import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Current } from "../api";
import { classify, LIGHT_ES, sunPosition } from "../uvmath";
import { Cloud } from "./Island";
import Island from "./Island";
import { Hat, Meter, Sprout, Sunglasses, Sunscreen } from "./Orbiters";
import Sun from "./Sun";

interface OrbiterDef {
  id: string;
  cls: string;
  vars: Record<string, string>;
  node: (uvi: number) => ReactNode;
  tip: (uvi: number) => string;
}

const ORBITERS: OrbiterDef[] = [
  { id: "meter", cls: "o-meter", vars: { "--orbit-x": "9px", "--orbit-y": "12px", "--card-rotate": "-6deg", "--float-duration": "7s", "--float-delay": "0s" },
    node: (u) => <Meter uvi={u} />, tip: (u) => `Medidor: el índice UV ahora es ${u.toFixed(1)}.` },
  { id: "sunscreen", cls: "o-sunscreen", vars: { "--orbit-x": "11px", "--orbit-y": "14px", "--card-rotate": "7deg", "--float-duration": "8.5s", "--float-delay": "-2.5s" },
    node: () => <Sunscreen />, tip: () => "Protector FPS 30+ (50+ si el UV es muy alto). Reaplique cada 2 horas." },
  { id: "glasses", cls: "o-glasses", vars: { "--orbit-x": "10px", "--orbit-y": "11px", "--card-rotate": "-4deg", "--float-duration": "10s", "--float-delay": "-5s" },
    node: () => <Sunglasses />, tip: () => "Lentes con filtro UV: el sol también daña los ojos." },
  { id: "hat", cls: "o-hat", vars: { "--orbit-x": "8px", "--orbit-y": "13px", "--card-rotate": "5deg", "--float-duration": "9s", "--float-delay": "-3.5s" },
    node: () => <Hat />, tip: () => "Sombrero de ala ancha: protege rostro, orejas y nuca." },
  { id: "sprout", cls: "o-sprout", vars: { "--orbit-x": "7px", "--orbit-y": "10px", "--card-rotate": "-5deg", "--float-duration": "8s", "--float-delay": "-1.2s" },
    node: () => <Sprout />, tip: () => "Cultivos: planifique labores y riego fuera de las horas pico." },
];

const CLOUDS = [
  { cls: "c1", orbitX: "26px", orbitY: "6px", dur: "9s", delay: "0s" },
  { cls: "c2", orbitX: "32px", orbitY: "7px", dur: "11s", delay: "-4s" },
  { cls: "c3", orbitX: "24px", orbitY: "5px", dur: "10s", delay: "-7s" },
  { cls: "c4", orbitX: "30px", orbitY: "7px", dur: "12s", delay: "-2s" },
  { cls: "c5", orbitX: "22px", orbitY: "5px", dur: "9.5s", delay: "-5s" },
];

/** One floating object: CSS orbit on the inner layer, pointer-drag with spring return on the outer. */
function Orbiter({ def, uvi, onTip }: { def: OrbiterDef; uvi: number; onTip: (t: string | null, id: string) => void }) {
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [returning, setReturning] = useState(false);
  const start = useRef<{ x: number; y: number; moved: number } | null>(null);

  const end = () => {
    if (!start.current) return;
    const wasClick = start.current.moved < 6;
    start.current = null;
    setDrag(null);
    setReturning(true);
    if (wasClick) onTip(def.tip(uvi), def.id);
  };

  return (
    <div
      className={`orbiter ${def.cls} ${drag ? "dragging" : ""}`}
      role="button" tabIndex={0} aria-label={def.tip(uvi)}
      style={{
        transform: drag ? `translate3d(${drag.x}px, ${drag.y}px, 0) scale(1.08) rotate(${drag.x / 18}deg)` : "translate3d(0,0,0)",
        transition: drag ? "none" : returning ? "transform .7s cubic-bezier(.2,.9,.25,1.35)" : undefined,
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { x: e.clientX, y: e.clientY, moved: 0 };
        setReturning(false);
        setDrag({ x: 0, y: 0 });
        onTip(null, def.id);
      }}
      onPointerMove={(e) => {
        if (!start.current) return;
        const dx = e.clientX - start.current.x, dy = e.clientY - start.current.y;
        start.current.moved = Math.max(start.current.moved, Math.hypot(dx, dy));
        setDrag({ x: dx, y: dy });
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onTransitionEnd={() => setReturning(false)}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTip(def.tip(uvi), def.id); } }}
    >
      <div className="hero-card" style={{ ...def.vars, animationPlayState: drag ? "paused" : undefined } as CSSProperties}>
        {def.node(uvi)}
      </div>
    </div>
  );
}

/** The sun follows the DEVICE clock (`nowMs`, refreshed each minute), latitude and date, so it keeps moving offline;
 *  the UV number on it is the last reading and is labelled elsewhere when it is not current (S-01). */
export default function HeroScene({ current, nowMs, onSunClick }: { current: Current | null; nowMs: number; onSunClick: () => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ text: string; id: string } | null>(null);
  const uvi = current?.uvi ?? 0;
  const light = classify(uvi).light;
  const sun = sunPosition(nowMs);

  // Cursor parallax: each layer reads --px/--py and multiplies by its own depth.
  const onMove = (e: React.PointerEvent) => {
    const r = stage.current?.getBoundingClientRect();
    if (!r || e.pointerType === "touch") return;
    stage.current!.style.setProperty("--px", String(((e.clientX - r.left) / r.width - 0.5) * 2));
    stage.current!.style.setProperty("--py", String(((e.clientY - r.top) / r.height - 0.5) * 2));
  };
  const onLeave = () => { stage.current?.style.setProperty("--px", "0"); stage.current?.style.setProperty("--py", "0"); };

  return (
    <div ref={stage} className="scene" onPointerMove={onMove} onPointerLeave={onLeave}>
      <div className="scene-sky" aria-hidden>
        <svg viewBox="0 0 100 70" preserveAspectRatio="none" className="sky-arc">
          <path d="M8 66 Q50 -46 92 66" fill="none" stroke="currentColor" strokeWidth="0.35" strokeDasharray="0.6 1.6" strokeLinecap="round" />
        </svg>
        {!sun && (
          <>
            <div className="moon" />
            {[[18, 20], [30, 8], [70, 14], [82, 28], [56, 6], [90, 12]].map(([x, y], i) => (
              <span key={i} className="star" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.5}s` }} />
            ))}
          </>
        )}
      </div>

      {sun && (
        <button className="sun-btn" onClick={onSunClick} style={{ left: `${sun.x * 100}%`, top: `${sun.y * 100}%` }}
          aria-label={current ? `Sol: índice UV ${uvi.toFixed(1)}, semáforo ${LIGHT_ES[light]}. Ir a mi semáforo` : "Sol. Ir a mi semáforo"}>
          <Sun uvi={uvi} light={light} size={118} />
          {current && <span className="sun-chip">UV {uvi.toFixed(1)}</span>}
        </button>
      )}

      <div className="scene-island"><Island /></div>

      <div className="scene-clouds" aria-hidden>
        {CLOUDS.map((c) => (
          <div key={c.cls} className={`cloud ${c.cls}`}>
            <div className="hero-card" style={{ "--orbit-x": c.orbitX, "--orbit-y": c.orbitY, "--card-rotate": "0deg", "--float-duration": c.dur, "--float-delay": c.delay } as CSSProperties}>
              <Cloud />
            </div>
          </div>
        ))}
      </div>

      {ORBITERS.map((o) => <Orbiter key={o.id} def={o} uvi={uvi} onTip={(t, id) => setTip(t ? { text: t, id } : null)} />)}

      <div className={`scene-tip ${tip ? "show" : ""}`} role="status" aria-live="polite">{tip?.text}</div>
      <p className="scene-hint" aria-hidden>Arrastra los objetos · toca para ver un consejo</p>
    </div>
  );
}
