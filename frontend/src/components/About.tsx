import { Database, EyeOff, FlaskConical } from "lucide-react";
import type { Current } from "../api";

export default function About({ current }: { current: Current | null }) {
  return (
    <>
      <div className="about-grid">
        <article className="panel about-card">
          <Database size={26} aria-hidden />
          <h3>De dónde salen los datos</h3>
          <p>
            El índice UV viene del modelo numérico de Open-Meteo para el punto de referencia
            {current?.elevation_m ? ` (altitud ${current.elevation_m} m)` : ""}. El estudio histórico contrasta Open-Meteo con NASA POWER.
            Los datos son públicos y están citados en el documento técnico.
          </p>
        </article>
        <article className="panel about-card">
          <FlaskConical size={26} aria-hidden />
          <h3>Qué falta validar</h3>
          <p>
            No es una medición hecha en el campus: los picos reales pueden ser mayores. Las reglas agrícolas son heurísticas y el tiempo
            hasta quemadura es una estimación educativa. Hasta comparar con un medidor UV portátil, trátelo como estimación.
          </p>
        </article>
        <article className="panel about-card">
          <EyeOff size={26} aria-hidden />
          <h3>Su privacidad</h3>
          <p>
            Su número de celular se guarda solo como código cifrado (hash); el número real se conserva únicamente mientras tenga alertas
            activadas. No pedimos ubicación.
          </p>
        </article>
      </div>
      <footer className="footer">
        <div className="footer-brand"><img className="footer-logo" src="/brand/uv-willak-logo-animated.svg" width={260} height={113} alt="UV Willak: alerta UV, Yachay Tech" loading="lazy" /></div>
        <p>UVbyTheOreos · Universidad Yachay Tech · Ideatón YOSW 2026 · Reto 6</p>
        <p className="muted">Ilustración del campus: Compufest, Yachay Tech (uso por confirmar con la organización).</p>
        <p className="muted">Hecho con datos abiertos. Parte del trabajo fue asistido por IA y está declarado en el documento técnico.</p>
      </footer>
    </>
  );
}
