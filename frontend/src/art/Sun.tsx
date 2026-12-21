import { useId } from "react";
import type { Light } from "../uvmath";

const HALO: Record<Light, string> = { green: "#35D400", yellow: "#FFD21F", red: "#FF3B3B" };

/**
 * The hero's moving "logo": a sun whose rays spin and whose halo takes the colour of the current
 * traffic light, pulsing faster and wider as the UV index rises.
 */
export default function Sun({ uvi, light, size = 120 }: { uvi: number; light: Light; size?: number }) {
  const id = useId().replace(/:/g, "");
  const intensity = Math.min(1.4, Math.max(0.15, uvi / 9));
  const rays = Array.from({ length: 16 }, (_, i) => i * 22.5);
  const len = 14 + 16 * Math.min(1, intensity);
  return (
    <svg
      className="sun" width={size} height={size} viewBox="-100 -100 200 200" aria-hidden
      style={{ ["--pulse" as string]: `${Math.max(1.4, 4.2 - intensity * 2.4)}s`, overflow: "visible" }}
    >
      <defs>
        <radialGradient id={`${id}-core`} cx="38%" cy="32%" r="80%">
          <stop offset="0" stopColor="#FFF4C2" />
          <stop offset="0.5" stopColor="#FFC93C" />
          <stop offset="1" stopColor="#F28C1B" />
        </radialGradient>
        <radialGradient id={`${id}-halo`}>
          <stop offset="0.55" stopColor={HALO[light]} stopOpacity="0.55" />
          <stop offset="1" stopColor={HALO[light]} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="sun-halo" r="98" fill={`url(#${id}-halo)`} />
      <g className="sun-rays">
        {rays.map((a, i) => (
          <rect key={a} x="-3.5" y={-62 - len} width="7" height={len} rx="3.5" fill="#FFC93C"
            opacity={i % 2 ? 0.7 : 1} transform={`rotate(${a})`} />
        ))}
      </g>
      <circle r="52" fill={`url(#${id}-core)`} />
      <circle r="52" fill="none" stroke={HALO[light]} strokeWidth="3" strokeOpacity="0.7" />
    </svg>
  );
}
