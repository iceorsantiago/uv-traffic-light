import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, G, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
import { FONT, GOLD } from "../theme";

/** Small sun mark: app bar, footer. */
export function SunMark({ size = 36, bg = "#7F1D43" }: { size?: number; bg?: string }) {
  const rays = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <RadialGradient id="mark-shine" cx="35%" cy="30%" r="80%">
          <Stop offset="0" stopColor="#FFE9A8" />
          <Stop offset="1" stopColor={GOLD} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect width="64" height="64" rx="16" fill={bg} />
      <G transform="translate(32 32)">
        {rays.map((a) => <Rect key={a} x="-1.8" y="-25" width="3.6" height="8" rx="1.8" fill={GOLD} transform={`rotate(${a})`} />)}
        <Circle r="13" fill={GOLD} />
        <Circle r="13" fill="url(#mark-shine)" />
      </G>
    </Svg>
  );
}

/**
 * Wordmark in the spirit of "COMPUFEST </2026>": a heavy word plus a tag drawn with dotted strokes.
 * `color` is the word colour; the tag takes `tagColor` (gold on the wine hero, wine on light).
 */
export function Wordmark({ size = 44, color = "#FFFFFF", tagColor = GOLD, tagline = true, taglineColor }: {
  size?: number; color?: string; tagColor?: string; tagline?: boolean; taglineColor?: string;
}) {
  const tagH = size * 0.8;
  const tagW = tagH * (250 / 52);
  return (
    <View style={s.col} accessible accessibilityRole="header" accessibilityLabel="UV Willak, semáforo de alerta UV, Yachay Tech">
      <View style={s.row} importantForAccessibility="no-hide-descendants">
        <Text style={[s.word, { fontSize: size, lineHeight: size * 1.05, color, fontFamily: FONT.black }]}>UV</Text>
        <Svg width={tagW} height={tagH} viewBox="0 0 250 52" style={{ marginLeft: size * 0.14 }}>
          <SvgText
            x="2" y="42" fill={tagColor}
            fontFamily={FONT.display} fontSize="50" letterSpacing="7"
          >
            {"WILLAK"}
          </SvgText>
        </Svg>
      </View>
      {tagline && (
        <Text style={[s.tag, { fontSize: Math.max(9, size * 0.2), color: taglineColor ?? color, fontFamily: FONT.semi }]}>
          ALERTA UV · YACHAY TECH
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  col: { alignItems: "flex-start" },
  row: { flexDirection: "row", alignItems: "flex-end", flexWrap: "wrap" },
  word: { letterSpacing: -1.2 },
  tag: { marginTop: 4, letterSpacing: 4, opacity: 0.8 },
});
