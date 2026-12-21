/** Floating objects around the island (original vector art). Each is drawn on a 96x96 canvas. */
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from "react-native-svg";
import { classify } from "../domain/classification";
import { FONT, LIGHT_BAR } from "../theme";

const props = { width: "100%", height: "100%", viewBox: "0 0 96 96", accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;

export function Sunscreen() {
  return (
    <Svg {...props}>
      <Defs><LinearGradient id="ss-body" x1="0" x2="1" y1="0" y2="0"><Stop offset="0" stopColor="#FFC93C" /><Stop offset="1" stopColor="#F29A1B" /></LinearGradient></Defs>
      <Rect x="30" y="26" width="38" height="62" rx="11" fill="url(#ss-body)" />
      <Rect x="38" y="10" width="22" height="20" rx="5" fill="#7F1D43" />
      <Rect x="42" y="4" width="14" height="9" rx="3" fill="#5A112F" />
      <Rect x="35" y="44" width="28" height="30" rx="8" fill="#fff" opacity="0.95" />
      <SvgText x="49" y="62" textAnchor="middle" fontFamily={FONT.black} fontSize="11" fill="#7F1D43">SPF</SvgText>
      <SvgText x="49" y="72" textAnchor="middle" fontFamily={FONT.black} fontSize="9" fill="#7F1D43">50+</SvgText>
      <Rect x="34" y="30" width="6" height="52" rx="3" fill="#fff" opacity="0.35" />
    </Svg>
  );
}

export function Sunglasses() {
  return (
    <Svg {...props}>
      <Defs><LinearGradient id="sg-lens" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#4A0F25" /><Stop offset="1" stopColor="#1E0610" /></LinearGradient></Defs>
      <Path d="M6 40 L16 36 M90 40 L80 36" stroke="#2B0A16" strokeWidth="5" strokeLinecap="round" />
      <Path d="M14 40 h26 a2 2 0 0 1 2 2 v10 a16 16 0 0 1 -16 16 h-2 a16 16 0 0 1 -16 -16 v-10 a2 2 0 0 1 2 -2 z" fill="url(#sg-lens)" />
      <Path d="M56 40 h26 a2 2 0 0 1 2 2 v10 a16 16 0 0 1 -16 16 h-2 a16 16 0 0 1 -16 -16 v-10 a2 2 0 0 1 2 -2 z" fill="url(#sg-lens)" />
      <Path d="M42 48 q6 -6 12 0" stroke="#2B0A16" strokeWidth="4" fill="none" strokeLinecap="round" />
      <Path d="M20 48 l10 -2 M62 48 l10 -2" stroke="#fff" strokeOpacity="0.55" strokeWidth="3" strokeLinecap="round" />
    </Svg>
  );
}

export function Hat() {
  return (
    <Svg {...props}>
      <Rect x="4" y="49" width="88" height="26" rx="13" fill="#E3B769" />
      <Rect x="4" y="49" width="88" height="22" rx="11" fill="#F3CF8B" />
      <Path d="M22 58 C 22 24, 74 24, 74 58 Z" fill="#F3CF8B" />
      <Path d="M22 58 C 22 46, 74 46, 74 58 L74 52 C 74 40, 22 40, 22 52 Z" fill="#7F1D43" />
      <Path d="M30 36 C 38 28, 58 28, 66 36" stroke="#fff" strokeOpacity="0.5" strokeWidth="3" fill="none" strokeLinecap="round" />
    </Svg>
  );
}

export function Sprout() {
  return (
    <Svg {...props}>
      <Path d="M48 62 C 48 44, 48 36, 48 26" stroke="#2F8F3A" strokeWidth="5" strokeLinecap="round" fill="none" />
      <Path d="M48 40 C 30 40, 20 28, 22 16 C 36 16, 48 24, 48 40 Z" fill="#43B04F" />
      <Path d="M48 34 C 66 34, 78 22, 74 10 C 60 10, 48 20, 48 34 Z" fill="#5CCB68" />
      <Path d="M26 62 h44 l-6 26 a5 5 0 0 1 -5 4 h-22 a5 5 0 0 1 -5 -4 z" fill="#C85A3A" />
      <Rect x="22" y="56" width="52" height="10" rx="5" fill="#E0714F" />
      <Rect x="26" y="68" width="6" height="18" rx="3" fill="#fff" opacity="0.25" />
    </Svg>
  );
}

/** UV meter card: the needle follows the live UV index. */
export function Meter({ uvi }: { uvi: number }) {
  const clamped = Math.min(14, Math.max(0, uvi));
  const angle = -90 + (clamped / 14) * 180;
  const cx = 48, cy = 62, r = 30;
  const pt = (a: number): [number, number] => [cx + r * Math.cos(((a - 90) * Math.PI) / 180), cy + r * Math.sin(((a - 90) * Math.PI) / 180)];
  const arc = (a0: number, a1: number, color: string) => {
    const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
    return <Path d={`M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`} stroke={color} strokeWidth="9" fill="none" />;
  };
  const light = classify(uvi).light;
  return (
    <Svg {...props}>
      <Rect x="6" y="12" width="84" height="72" rx="14" fill="#fff" />
      <Rect x="6" y="12" width="84" height="72" rx="14" fill="none" stroke="#E9CFD9" strokeWidth="2" />
      {arc(-90, -90 + (3 / 14) * 180, LIGHT_BAR.green)}
      {arc(-90 + (3 / 14) * 180, -90 + (6 / 14) * 180, LIGHT_BAR.yellow)}
      {arc(-90 + (6 / 14) * 180, 90, LIGHT_BAR.red)}
      <G transform={`rotate(${angle} ${cx} ${cy})`}>
        <Path d={`M${cx} ${cy} L${cx} ${cy - 26}`} stroke="#2B0A16" strokeWidth="3.5" strokeLinecap="round" />
      </G>
      <Circle cx={cx} cy={cy} r="5" fill="#2B0A16" />
      <SvgText x="48" y="78" textAnchor="middle" fontFamily={FONT.display} fontSize="13" fill={LIGHT_BAR[light]}>{`UV ${uvi.toFixed(1)}`}</SvgText>
    </Svg>
  );
}
