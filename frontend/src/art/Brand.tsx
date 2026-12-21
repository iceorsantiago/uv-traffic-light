import type { CSSProperties } from "react";

/** Small sun mark: used in the nav, favicon and footer. */
export function SunMark({ size = 36, className = "" }: { size?: number; className?: string }) {
  const rays = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="currentColor" className="mark-bg" />
      <g transform="translate(32 32)">
        {rays.map((a) => (
          <rect key={a} x="-1.8" y="-25" width="3.6" height="8" rx="1.8" fill="#F5B335" transform={`rotate(${a})`} />
        ))}
        <circle r="13" fill="#F5B335" />
        <circle r="13" fill="url(#mark-shine)" />
      </g>
      <defs>
        <radialGradient id="mark-shine" cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#FFE9A8" />
          <stop offset="1" stopColor="#F5B335" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

/**
 * Wordmark in the spirit of "COMPUFEST </2026>": a heavy word plus a tag drawn with dotted strokes.
 * Colours come from CSS (currentColor), so it works on the wine hero (white) and on light (wine).
 */
export function Wordmark({ scale = 1, tagline = true, className = "", style }: { scale?: number; tagline?: boolean; className?: string; style?: CSSProperties }) {
  return (
    <div className={`wordmark ${className}`} style={{ ...style, ["--wm-scale" as string]: scale }}>
      <div className="wordmark-row">
        <span className="wordmark-word">UV</span>
        <svg className="wordmark-tag" viewBox="0 0 250 52" aria-label="WILLAK" role="img">
          <text
            x="2" y="42" fill="currentColor" fontFamily="Anton, Impact, sans-serif" fontSize="50" letterSpacing="7"
          >
            {"WILLAK"}
          </text>
        </svg>
      </div>
      {tagline && <p className="wordmark-tagline">Alerta UV · Yachay Tech</p>}
    </div>
  );
}
