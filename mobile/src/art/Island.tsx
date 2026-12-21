import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";

/** Floating island: a wine-toned volcano with campus buildings, drawn as original vector art. */
export default function Island() {
  const buildings = [
    { x: 248, w: 26, h: 30 }, { x: 280, w: 30, h: 44 }, { x: 316, w: 24, h: 26 }, { x: 346, w: 34, h: 52 },
    { x: 386, w: 28, h: 34 }, { x: 420, w: 36, h: 48 }, { x: 462, w: 26, h: 28 }, { x: 494, w: 30, h: 40 },
    { x: 530, w: 24, h: 30 },
  ];
  const trees = [236, 266, 306, 340, 380, 414, 458, 490, 526, 560];
  return (
    <Svg width="100%" height="100%" viewBox="0 0 800 470" preserveAspectRatio="xMidYMid meet" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id="il-under" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#A33060" /><Stop offset="1" stopColor="#3A0F20" /></LinearGradient>
        <LinearGradient id="il-top" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#F08DB2" /><Stop offset="1" stopColor="#C9527E" /></LinearGradient>
        <LinearGradient id="il-peak" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#E0709B" /><Stop offset="1" stopColor="#9C2D5B" /></LinearGradient>
        <LinearGradient id="il-ridge" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#C9527E" /><Stop offset="1" stopColor="#7A1B3F" /></LinearGradient>
        <RadialGradient id="il-crater" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFD78A" /><Stop offset="1" stopColor="#FFD78A" stopOpacity="0" /></RadialGradient>
      </Defs>

      <Path d="M52 300 C 90 410, 260 452, 400 456 C 540 452, 710 410, 748 300 C 640 336, 520 346, 400 346 C 280 346, 160 336, 52 300 Z" fill="url(#il-under)" />
      <Path d="M150 352 L170 400 L196 360 Z M300 372 L330 438 L362 378 Z M452 376 L488 440 L520 372 Z M600 352 L628 400 L650 346 Z" fill="#4A1228" opacity="0.8" />

      <Polygon points="86,304 196,196 286,304" fill="url(#il-ridge)" />
      <Polygon points="508,304 618,206 722,304" fill="url(#il-ridge)" />
      <Polygon points="170,310 318,160 400,92 482,160 632,310" fill="url(#il-peak)" />
      <Polygon points="400,92 482,160 632,310 470,310 430,200" fill="#5A112F" opacity="0.35" />
      <Path d="M368 128 L400 92 L434 126 L420 134 L404 118 L388 136 Z" fill="#FDEFF4" />
      <Ellipse cx="400" cy="96" rx="26" ry="14" fill="url(#il-crater)" />

      <Ellipse cx="400" cy="312" rx="352" ry="46" fill="url(#il-top)" />
      <Ellipse cx="400" cy="304" rx="338" ry="36" fill="#F7A9C6" opacity="0.5" />

      <G>
        {buildings.map((b) => (
          <G key={b.x}>
            <Rect x={b.x} y={314 - b.h} width={b.w} height={b.h} rx="2.5" fill="#FBEAF0" />
            <Rect x={b.x} y={314 - b.h} width={b.w} height="4" rx="2" fill="#E6BFCD" />
            {Array.from({ length: Math.max(2, Math.floor(b.h / 12)) }, (_, r) => (
              <G key={r}>
                <Rect x={b.x + 5} y={314 - b.h + 9 + r * 11} width="5" height="5" fill="#7F1D43" opacity="0.85" />
                <Rect x={b.x + b.w - 10} y={314 - b.h + 9 + r * 11} width="5" height="5" fill="#7F1D43" opacity="0.85" />
              </G>
            ))}
          </G>
        ))}
        {trees.map((x, i) => (
          <G key={x}>
            <Circle cx={x} cy={312 - (i % 2) * 2} r={8 + (i % 3)} fill="#E7789F" />
            <Circle cx={x - 3} cy={309 - (i % 2) * 2} r="4" fill="#F7A9C6" opacity="0.9" />
          </G>
        ))}
      </G>
      <Ellipse cx="400" cy="318" rx="352" ry="46" fill="none" stroke="#FBEAF0" strokeOpacity="0.35" strokeWidth="2" />
    </Svg>
  );
}

export function Cloud() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 170 72" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <G fill="#fff">
        <Circle cx="48" cy="46" r="22" /><Circle cx="80" cy="32" r="29" /><Circle cx="116" cy="42" r="25" />
        <Rect x="26" y="44" width="116" height="26" rx="13" />
      </G>
      <Rect x="38" y="58" width="96" height="10" rx="5" fill="#F6DCE5" opacity="0.7" />
    </Svg>
  );
}
