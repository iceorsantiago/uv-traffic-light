import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { classify, LIGHTS, type Light } from "../domain/classification";
import { FONT, LAMP_ON, WINE } from "../theme";
import WhoBar from "./WhoBar";

const LAMPS: Light[] = ["red", "yellow", "green"];

/**
 * Traffic-light card. The colour is never the only signal: the word (VERDE/AMARILLO/ROJO), the WHO
 * level name and the number are always rendered, and the whole block has one spoken label.
 */
export default function SemaphoreHero({ uvi }: { uvi: number }) {
  const level = classify(uvi);
  const lit = LAMP_ON[level.light];
  return (
    <LinearGradient
      colors={[WINE[700], WINE[950]]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={s.card}
      accessible
      accessibilityLabel={`Índice UV ${uvi.toFixed(1)}. Semáforo ${LIGHTS[level.light].es}. Nivel ${level.name}. ${LIGHTS[level.light].headline}`}
    >
      <View style={s.housing} importantForAccessibility="no-hide-descendants">
        {LAMPS.map((l) => (
          <View key={l} style={[s.lamp, l === level.light ? { backgroundColor: LAMP_ON[l], shadowColor: LAMP_ON[l], shadowOpacity: 0.95, shadowRadius: 18, elevation: 12 } : { backgroundColor: "#3B2A32" }]} />
        ))}
      </View>
      <View style={s.text}>
        <Text style={[s.uvi, { fontFamily: FONT.display }]}>{uvi.toFixed(1)}</Text>
        <Text style={[s.sub, { fontFamily: FONT.regular }]}>Índice UV</Text>
        <View style={[s.pill, { backgroundColor: level.hex }]}>
          <Text style={{ color: level.key === "moderate" ? "#1A1A1A" : "#FFFFFF", fontFamily: FONT.black, fontSize: 13 }}>{level.name}</Text>
        </View>
        <Text style={[s.word, { color: lit, fontFamily: FONT.black }]}>{LIGHTS[level.light].es}</Text>
        <Text style={[s.headline, { fontFamily: FONT.bold }]}>{LIGHTS[level.light].headline}</Text>
      </View>
      <View style={s.bar}><WhoBar uvi={uvi} /></View>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  bar: { flexBasis: "100%", width: "100%" },
  card: { borderRadius: 26, padding: 20, flexDirection: "row", flexWrap: "wrap", gap: 18, alignItems: "center", shadowColor: WINE[950], shadowOpacity: 0.45, shadowRadius: 22, shadowOffset: { width: 0, height: 14 }, elevation: 6 },
  housing: { backgroundColor: "#130810", borderRadius: 40, padding: 10, gap: 9 },
  lamp: { width: 56, height: 56, borderRadius: 28 },
  text: { flex: 1 },
  uvi: { color: "#fff", fontSize: 68, lineHeight: 72 },
  sub: { color: "rgba(255,255,255,0.75)", fontSize: 14, marginBottom: 6 },
  pill: { alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 3, borderRadius: 999, marginBottom: 8 },
  word: { fontSize: 26, letterSpacing: 2 },
  headline: { color: "#fff", fontSize: 15, lineHeight: 20 },
});
