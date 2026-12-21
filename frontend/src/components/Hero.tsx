import { ArrowRight, Radio, WifiOff } from "lucide-react";
import type { Current } from "../api";
import HeroScene from "../art/HeroScene";
import { useCountUp } from "../hooks";
import { LIGHTS, actionLine, classify, minutesToBurn } from "../uvmath";
import WhoBar from "./WhoBar";

/** Readings older than this are shown as "no actual" (the server also flags its own stale data). */
export const STALE_AFTER_MIN = 30;

function Tile({ value, label, sub, tone }: { value: string; label: string; sub?: string; tone?: string }) {
  return (
    <div className={`tile ${tone ?? ""}`}>
      <div className="tile-box"><span>{value}</span></div>
      <span className="tile-label">{label}</span>
      {sub && <span className="tile-sub">{sub}</span>}
    </div>
  );
}

interface Props {
  current: Current | null;
  offline: boolean;
  /** When the reading was received on this device (epoch ms), for an honest "hace X min". */
  fetchedAt: number | null;
  nowMs: number;
  skin: number | null;
  onGo: (id: string) => void;
}

/** How the number was obtained: never show a UV without saying so (safety UX rule). */
function readingStatus(current: Current | null, offline: boolean, fetchedAt: number | null, nowMs: number) {
  if (!current) return { label: "Conectando con el sol…", warn: false };
  const age = fetchedAt === null ? null : Math.max(0, Math.floor((nowMs - fetchedAt) / 60000));
  const ago = age === null ? "" : age < 1 ? " · ahora" : ` · hace ${age} min`;
  if (offline) return { label: `ESTIMADO · sin conexión${ago}`, warn: true };
  if (current.stale || (age !== null && age > STALE_AFTER_MIN)) return { label: `NO ACTUAL${ago}`, warn: true };
  return { label: `ESTIMADO PARA ESTA HORA${ago}`, warn: false };
}

export default function Hero({ current, offline, fetchedAt, nowMs, skin, onGo }: Props) {
  const uvi = current?.uvi ?? 0;
  const lvl = classify(uvi);
  const light = LIGHTS[lvl.light];
  const burnSkin = skin ?? 3;
  const burn = current ? minutesToBurn(uvi, burnSkin) : null;
  const shown = useCountUp(uvi, 1);
  const burnShown = useCountUp(burn ?? 0, 0);
  const status = readingStatus(current, offline, fetchedAt, nowMs);

  return (
    <section id="top" className="hero">
      <div className="hero-bg" aria-hidden />
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <div className="pill">
            {offline ? <WifiOff size={15} aria-hidden /> : <Radio size={15} aria-hidden />}
            <span>{offline ? "Sin conexión · última lectura" : "Pronóstico del modelo"} · Yachay Tech · Urcuquí</span>
          </div>

          {/* Phone: no big wordmark, paragraph or sources strip: the brand is in the top bar (H-01). */}
          <img className="hero-logo hero-desk" src="/brand/uv-willak-logo-reversed-animated.svg" width={440} height={191} alt="UV Willak: alerta UV, Yachay Tech" />
          <p className="hero-lead hero-desk">
            El sol de Imbabura, traducido a un color. Datos reales de radiación UV, consejos para tu piel y para tus cultivos,
            y respuestas por SMS cuando no hay internet.
          </p>
          <div className="hero-rule hero-desk" />
          <p className="hero-kicker hero-desk">{current ? "El índice UV ahora" : "Conectando con el sol…"}</p>
          <div className="tiles hero-desk">
            <Tile value={current ? shown : "--"} label="Índice UV" tone="big" />
            <Tile value={current ? lvl.name : "--"} label="Nivel OMS" tone="word" />
            <Tile value={current ? light.es : "--"} label="Semáforo" tone={`light ${lvl.light}`} />
            <Tile value={current ? (burn === null ? "—" : burnShown) : "--"} label="Min. a quemarse" sub={`piel tipo ${burnSkin}`} />
          </div>
          <div className="hero-cta hero-desk">
            <button className="btn btn-light" onClick={() => onGo("hoy")}>Ver mi semáforo <ArrowRight size={18} aria-hidden /></button>
            <button className="btn btn-ghost" onClick={() => onGo("explora")}>Explorar el UV</button>
          </div>
        </div>

        <div className="hero-art">
          <HeroScene current={current} nowMs={nowMs} onSunClick={() => onGo("hoy")} />

          {/* Phone-only compact risk card under the sun (H-02) */}
          <div className="hero-risk" role="group" aria-label="Riesgo UV ahora">
            <div className="risk-top">
              <span className="risk-uvi" aria-label={current ? `Índice UV ${uvi.toFixed(1)}` : "Sin lectura todavía"}>{current ? shown : "--"}</span>
              <div className="risk-text">
                <span className={`risk-word ${current ? lvl.light : "none"}`}>{current ? light.es : "SIN LECTURA"}</span>
                {current && <span className="who-pill" style={{ background: lvl.hex, color: lvl.key === "moderate" ? "#1a1a1a" : "#fff" }}>{lvl.name}</span>}
              </div>
            </div>
            <p className="risk-action">{current ? actionLine(uvi) : "Esperando la primera lectura del UV."}</p>
            <div className="risk-meta">
              <span className={`status-chip ${status.warn ? "warn" : ""}`}>{status.label}</span>
              {current && <span>{burn === null ? "Sin riesgo de quemadura ahora" : `≈ ${burn} min a quemarse · piel tipo ${burnSkin}`}</span>}
            </div>
            {current && <WhoBar uvi={uvi} compact />}
          </div>
        </div>
      </div>

      <div className="wrap hero-strip hero-desk">
        <span>Datos abiertos</span><b>Open-Meteo</b><i /><b>NASA POWER</b><i /><b>Escala OMS</b><i /><b>Yachay Tech</b><i /><b>Ideatón YOSW 2026</b>
      </div>
    </section>
  );
}
