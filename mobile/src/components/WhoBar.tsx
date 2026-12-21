import { StyleSheet, Text, View } from "react-native";
import { classify, LEVELS } from "../domain/classification";
import { FONT } from "../theme";

const RANGES = ["0–2", "3–5", "6–7", "8–10", "11+"];

/**
 * The 5-level WHO bar under the 3-colour headline (D-02): the headline keeps the semaforo simple (RF-02), the bar
 * keeps the recognised scale visible (RF-01). Colour is never the only signal: names and ranges are text.
 */
export default function WhoBar({ uvi, compact = false }: { uvi: number; compact?: boolean }) {
  const lvl = classify(uvi);
  const idx = LEVELS.findIndex((l) => l.key === lvl.key);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Escala OMS: nivel ${lvl.name}, índice ${uvi.toFixed(1)}`} style={s.wrap}>
      <View style={s.track} importantForAccessibility="no-hide-descendants">
        {LEVELS.map((l, i) => (
          <View key={l.key} style={[s.seg, { backgroundColor: l.hex, opacity: i === idx ? 1 : 0.45, transform: [{ scaleY: i === idx ? 1.45 : 1 }], height: compact ? 10 : 14 }, i === idx && s.on]} />
        ))}
        <View style={[s.mark, { left: `${(idx + 0.5) * 20}%` }]} />
      </View>
      <View style={s.labels} importantForAccessibility="no-hide-descendants">
        {LEVELS.map((l, i) => (
          <View key={l.key} style={s.lab}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[s.name, { fontFamily: i === idx ? FONT.black : FONT.regular, color: i === idx ? "#fff" : "rgba(255,255,255,0.7)", fontSize: compact ? 10 : 11 }]}>{l.name}</Text>
            {!compact && <Text style={[s.range, { fontFamily: FONT.regular }]}>{RANGES[i]}</Text>}
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { width: "100%", marginTop: 6 },
  track: { flexDirection: "row", gap: 3, marginBottom: 7, alignItems: "center" },
  seg: { flex: 1, borderRadius: 4 },
  on: { borderWidth: 2, borderColor: "rgba(255,255,255,0.9)" },
  mark: { position: "absolute", top: -9, marginLeft: -6, width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 8, borderLeftColor: "transparent", borderRightColor: "transparent", borderTopColor: "#fff" },
  labels: { flexDirection: "row", gap: 3 },
  lab: { flex: 1, alignItems: "center" },
  name: { textAlign: "center" },
  range: { fontSize: 10, color: "rgba(255,255,255,0.6)" },
});
