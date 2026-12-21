/** Floating objects around the island (original vector art). Each is 96x96. */
import { LIGHT_HEX, classify } from "../uvmath";

export function Sunscreen() {
  return (
    <svg viewBox="0 0 96 96" aria-hidden>
      <defs>
        <linearGradient id="ss-body" x1="0" x2="1"><stop offset="0" stopColor="#FFC93C" /><stop offset="1" stopColor="#F29A1B" /></linearGradient>
      </defs>
      <rect x="30" y="26" width="38" height="62" rx="11" fill="url(#ss-body)" />
      <rect x="38" y="10" width="22" height="20" rx="5" fill="#7F1D43" />
      <rect x="42" y="4" width="14" height="9" rx="3" fill="#5A112F" />
      <rect x="35" y="44" width="28" height="30" rx="8" fill="#fff" opacity="0.95" />
      <text x="49" y="62" textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight="800" fontSize="11" fill="#7F1D43">SPF</text>
      <text x="49" y="72" textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight="800" fontSize="9" fill="#7F1D43">50+</text>
      <rect x="34" y="30" width="6" height="52" rx="3" fill="#fff" opacity="0.35" />
    </svg>
  );
}

export function Sunglasses() {
  return (
    <svg viewBox="0 0 96 96" aria-hidden>
      <defs>
        <linearGradient id="sg-lens" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4A0F25" /><stop offset="1" stopColor="#1E0610" /></linearGradient>
      </defs>
      <path d="M6 40 L16 36 M90 40 L80 36" stroke="#2B0A16" strokeWidth="5" strokeLinecap="round" />
      <path d="M14 38 h26 a2 2 0 0 1 2 2 v10 a16 16 0 0 1 -16 16 h-2 a16 16 0 0 1 -16 -16 v-10 a2 2 0 0 1 2 -2 z" transform="translate(0 2)" fill="url(#sg-lens)" />
      <path d="M56 38 h26 a2 2 0 0 1 2 2 v10 a16 16 0 0 1 -16 16 h-2 a16 16 0 0 1 -16 -16 v-10 a2 2 0 0 1 2 -2 z" transform="translate(0 2)" fill="url(#sg-lens)" />
      <path d="M42 46 q6 -6 12 0" stroke="#2B0A16" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M20 46 l10 -2 M62 46 l10 -2" stroke="#fff" strokeOpacity="0.55" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Hat() {
  return (
    <svg viewBox="0 0 96 96" aria-hidden>
      <ellipse cx="48" cy="62" rx="44" ry="13" fill="#E3B769" />
      <ellipse cx="48" cy="60" rx="44" ry="11" fill="#F3CF8B" />
      <path d="M22 58 C 22 24, 74 24, 74 58 Z" fill="#F3CF8B" />
      <path d="M22 58 C 22 46, 74 46, 74 58 L74 52 C 74 40, 22 40, 22 52 Z" fill="#7F1D43" />
      <path d="M30 36 C 38 28, 58 28, 66 36" stroke="#fff" strokeOpacity="0.5" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Sprout() {
  return (
    <svg viewBox="0 0 96 96" aria-hidden>
      <path d="M48 62 C 48 44, 48 36, 48 26" stroke="#2F8F3A" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M48 40 C 30 40, 20 28, 22 16 C 36 16, 48 24, 48 40 Z" fill="#43B04F" />
      <path d="M48 34 C 66 34, 78 22, 74 10 C 60 10, 48 20, 48 34 Z" fill="#5CCB68" />
      <path d="M26 62 h44 l-6 26 a5 5 0 0 1 -5 4 h-22 a5 5 0 0 1 -5 -4 z" fill="#C85A3A" />
      <rect x="22" y="56" width="52" height="10" rx="5" fill="#E0714F" />
      <rect x="26" y="68" width="6" height="18" rx="3" fill="#fff" opacity="0.25" />
    </svg>
  );
}

/** UV meter card: the needle follows the live UV index. */
export function Meter({ uvi }: { uvi: number }) {
  const clamped = Math.min(14, Math.max(0, uvi));
  const angle = -90 + (clamped / 14) * 180;
  const cx = 48, cy = 62, r = 30;
  const arc = (a0: number, a1: number, color: string) => {
    const p = (a: number) => [cx + r * Math.cos(((a - 90) * Math.PI) / 180), cy + r * Math.sin(((a - 90) * Math.PI) / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return <path d={`M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`} stroke={color} strokeWidth="9" fill="none" />;
  };
  const light = classify(uvi).light;
  return (
    <svg viewBox="0 0 96 96" aria-hidden>
      <rect x="6" y="12" width="84" height="72" rx="14" fill="#fff" />
      <rect x="6" y="12" width="84" height="72" rx="14" fill="none" stroke="#E9CFD9" strokeWidth="2" />
      {arc(-90, -90 + (3 / 14) * 180, LIGHT_HEX.green)}
      {arc(-90 + (3 / 14) * 180, -90 + (6 / 14) * 180, LIGHT_HEX.yellow)}
      {arc(-90 + (6 / 14) * 180, 90, LIGHT_HEX.red)}
      <g transform={`rotate(${angle} ${cx} ${cy})`} style={{ transition: "transform 1.2s cubic-bezier(.3,1.4,.5,1)" }}>
        <path d={`M${cx} ${cy} L${cx} ${cy - 26}`} stroke="#2B0A16" strokeWidth="3.5" strokeLinecap="round" />
      </g>
      <circle cx={cx} cy={cy} r="5" fill="#2B0A16" />
      <text x="48" y="78" textAnchor="middle" fontFamily="Anton, Impact, sans-serif" fontSize="13" fill={LIGHT_HEX[light]}>UV {uvi.toFixed(1)}</text>
    </svg>
  );
}
