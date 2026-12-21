import type { ColorValue } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";

/** Six tiny line icons (24x24 grid, 2px stroke): replaces a whole icon library to keep the APK small. */
type P = { color: ColorValue; size?: number };
const base = (color: ColorValue, size: number) => ({ width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" }) as const;

export const SunIcon = ({ color, size = 22 }: P) => (
  <Svg {...base(color, size)}>
    <Circle cx="12" cy="12" r="4" />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
      const r = (a * Math.PI) / 180, x = Math.sin(r), y = -Math.cos(r);
      return <Line key={a} x1={12 + 7.5 * x} y1={12 + 7.5 * y} x2={12 + 10 * x} y2={12 + 10 * y} />;
    })}
  </Svg>
);
export const ClockIcon = ({ color, size = 22 }: P) => (
  <Svg {...base(color, size)}><Circle cx="12" cy="12" r="10" /><Path d="M12 6v6l4 2" /></Svg>
);
export const SproutIcon = ({ color, size = 22 }: P) => (
  <Svg {...base(color, size)}>
    <Path d="M12 21V11" /><Path d="M12 14C8 14 5 11.5 5 8c4 0 7 2.5 7 6z" /><Path d="M12 11c0-4 2.5-7 7-7 0 4-2.5 7-7 7z" />
  </Svg>
);
export const UserIcon = ({ color, size = 22 }: P) => (
  <Svg {...base(color, size)}><Circle cx="12" cy="8" r="4" /><Path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></Svg>
);
export const InfoIcon = ({ color, size = 22 }: P) => (
  <Svg {...base(color, size)}><Circle cx="12" cy="12" r="10" /><Line x1="12" y1="11" x2="12" y2="17" /><Line x1="12" y1="7.5" x2="12.01" y2="7.5" /></Svg>
);
export const ResetIcon = ({ color, size = 14 }: P) => (
  <Svg {...base(color, size)}><Path d="M3 12a9 9 0 1 0 3-6.7" /><Path d="M3 4v5h5" /></Svg>
);
export const LocateIcon = ({ color, size = 22 }: P) => (
  <Svg {...base(color, size)}>
    <Circle cx="12" cy="12" r="7" /><Circle cx="12" cy="12" r="2.2" />
    <Line x1="12" y1="1.5" x2="12" y2="5" /><Line x1="12" y1="19" x2="12" y2="22.5" />
    <Line x1="1.5" y1="12" x2="5" y2="12" /><Line x1="19" y1="12" x2="22.5" y2="12" />
  </Svg>
);
