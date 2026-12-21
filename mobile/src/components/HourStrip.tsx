import Svg, { G, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { classify } from "../domain/classification";
import type { HourPoint } from "../domain/planner";
import { FONT, LIGHT_BAR, WINE, usePalette } from "../theme";

export const CHART_W = 340, CHART_H = 200, PAD_L = 8, PAD_R = 8, PAD_B = 22, PAD_T = 14;
export const FIRST_HOUR = 5, LAST_HOUR = 19; // daylight at the equator

export const daylight = (hours: HourPoint[]) =>
  hours.filter((h) => { const hr = Number(h.time.slice(11, 13)); return hr >= FIRST_HOUR && hr <= LAST_HOUR; });

/** Hourly UV bars coloured by traffic light; `selected` outlines one hour, `nowHour` is marked with a pointer. */
export default function HourStrip({ hours, nowHour, selected }: { hours: HourPoint[]; nowHour: number | null; selected: number | null }) {
  const p = usePalette();
  const shown = daylight(hours);
  if (!shown.length) return null;
  const max = Math.max(11, ...shown.map((h) => h.uvi));
  const bw = (CHART_W - PAD_L - PAD_R) / shown.length;
  const y = (v: number) => CHART_H - PAD_B - (v / max) * (CHART_H - PAD_B - PAD_T);
  const summary = shown.map((h) => `${h.time.slice(11, 13)} horas: UV ${h.uvi.toFixed(1)}, ${classify(h.uvi).light}`).join(". ");

  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${CHART_W} ${CHART_H}`} accessibilityLabel={`Gráfico de UV por hora. ${summary}`}>
      {[3, 6, 8, 11].map((t) => <Line key={t} x1={PAD_L} x2={CHART_W - PAD_R} y1={y(t)} y2={y(t)} stroke={p.line} strokeDasharray="3 4" />)}
      {shown.map((h, i) => {
        const hr = Number(h.time.slice(11, 13));
        const x = PAD_L + i * bw;
        const light = classify(h.uvi).light;
        const isSel = selected === i;
        return (
          <G key={h.time}>
            <Rect x={x + 2} y={y(h.uvi)} width={bw - 4} height={Math.max(2, CHART_H - PAD_B - y(h.uvi))} rx={4} fill={LIGHT_BAR[light]}
              opacity={nowHour !== null && hr < nowHour ? 0.45 : 1} stroke={isSel ? WINE[800] : "none"} strokeWidth={2.5} />
            <SvgText x={x + bw / 2} y={CHART_H - 6} fontSize={10} fill={isSel ? WINE[700] : p.muted} fontFamily={isSel ? FONT.black : FONT.regular} textAnchor="middle">{hr}</SvgText>
            {nowHour === hr && <Path d={`M${x + bw / 2 - 6} ${PAD_T - 12} h12 l-6 8 z`} fill={WINE[700]} />}
          </G>
        );
      })}
    </Svg>
  );
}
