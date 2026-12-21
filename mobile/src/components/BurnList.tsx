import { Pressable, StyleSheet, Text, View } from "react-native";
import { minutesToBurn, SKIN_TYPES_ES } from "../domain/exposure";
import { FONT, LIGHT_BAR, WINE, usePalette } from "../theme";

/** Minutes until sunburn per skin type as bars; tapping a row sets the user's skin type. */
export default function BurnList({ uvi, skin, onPick }: { uvi: number; skin: number | null; onPick: (n: number) => void }) {
  const p = usePalette();
  return (
    <View style={{ gap: 4 }}>
      {[1, 2, 3, 4, 5, 6].map((t) => {
        const m = minutesToBurn(uvi, t);
        const pct = m === null ? 100 : Math.min(100, Math.max(6, (m / 90) * 100));
        const color = m === null || m >= 40 ? LIGHT_BAR.green : m >= 15 ? LIGHT_BAR.yellow : LIGHT_BAR.red;
        const mine = skin === t;
        return (
          <Pressable key={t} accessibilityRole="button" accessibilityState={{ selected: mine }}
            accessibilityLabel={`Piel tipo ${t}, ${SKIN_TYPES_ES[t]}: ${m === null ? "sin riesgo" : `${m} minutos`}. ${mine ? "Es su tipo." : "Toque para elegirlo."}`}
            onPress={() => onPick(t)}
            style={[s.row, { borderColor: mine ? WINE[500] : "transparent", backgroundColor: mine ? p.soft : "transparent" }]}>
            <View style={s.line}>
              <Text style={[s.type, { color: p.text, fontFamily: FONT.black }]}>{`Tipo ${t}`}</Text>
              <View style={s.track}><View style={{ width: `${pct}%`, height: "100%", backgroundColor: color, borderRadius: 99 }} /></View>
              <Text style={[s.min, { color: p.text, fontFamily: FONT.black }]}>{m === null ? "sin riesgo" : `${m} min`}</Text>
            </View>
            <Text style={{ color: p.muted, fontSize: 12.5, fontFamily: FONT.regular }}>{SKIN_TYPES_ES[t]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  row: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, gap: 2 },
  line: { flexDirection: "row", alignItems: "center", gap: 10 },
  type: { width: 58, fontSize: 14 },
  track: { flex: 1, height: 10, borderRadius: 99, backgroundColor: "#EFE3E8", overflow: "hidden" },
  min: { width: 74, textAlign: "right", fontSize: 14 },
});
