import { useMemo, useRef, useState } from "react";
import { PanResponder, Pressable, StyleSheet, Text, View, type HostInstance } from "react-native";
import Sun from "../art/Sun";
import { healthAdvice } from "../domain/advice";
import { classify, LIGHT_ES } from "../domain/classification";
import { minutesToBurn } from "../domain/exposure";
import { SLIDER_MAX, sliderValue, sliderX } from "../domain/sun";
import { FONT, LAMP_ON, LIGHT_BAR, WINE, usePalette } from "../theme";
import { ResetIcon } from "./Icons";
import { Card, H2 } from "./ui";

const PRESETS = [
  { label: "Amanecer", uvi: 1.5 },
  { label: "Media mañana", uvi: 5 },
  { label: "Mediodía hoy", uvi: 9.7 },
  { label: "Pico extremo", uvi: 12.5 },
];
const SKINS = [1, 2, 3, 4, 5, 6];
const THUMB = 34;

/** "What if the UV were...?" A simulation computed on the phone, labelled as such. */
export default function Explorer({ liveUvi, skin }: { liveUvi: number | null; skin: number | null }) {
  const p = usePalette();
  const [uvi, setUvi] = useState(liveUvi ?? 6);
  const [touched, setTouched] = useState(false);
  const shown = !touched && liveUvi !== null ? liveUvi : uvi; // follow live data until the user takes over
  const lvl = classify(shown);
  const mySkin = skin ?? 3;

  const track = useRef<HostInstance>(null);
  const geom = useRef({ left: 0, width: 0 });
  const measure = (cb: () => void) => track.current?.measureInWindow((x, _y, w) => { geom.current = { left: x, width: w }; cb(); });
  const setFromPageX = (pageX: number) => { setTouched(true); setUvi(sliderValue(pageX - geom.current.left, geom.current.width)); };
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => measure(() => setFromPageX(e.nativeEvent.pageX)),
    onPanResponderMove: (_e, g) => setFromPageX(g.moveX),
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const [trackW, setTrackW] = useState(0);
  const step = (d: number) => { setTouched(true); setUvi(Math.min(SLIDER_MAX, Math.max(0, Math.round((shown + d) * 10) / 10))); };

  return (
    <Card style={{ gap: 14 }}>
      <H2>¿Y si el UV fuera…?</H2>
      <View style={s.stage}>
        <Sun uvi={shown} light={lvl.light} size={112} />
        <View style={s.read}>
          <Text style={[s.uvi, { fontFamily: FONT.display }]}>{shown.toFixed(1)}</Text>
          <View style={[s.pill, { backgroundColor: lvl.hex }]}><Text style={{ color: lvl.key === "moderate" ? "#1A1A1A" : "#fff", fontFamily: FONT.black, fontSize: 13 }}>{lvl.name}</Text></View>
          <Text style={[s.word, { color: lvl.light === "yellow" ? "#B88400" : LIGHT_BAR[lvl.light], fontFamily: FONT.black }]}>{LIGHT_ES[lvl.light]}</Text>
        </View>
      </View>

      <Text style={[s.label, { color: p.text, fontFamily: FONT.bold }]}>Mueva el sol sobre la barra</Text>
      <View
        ref={track} onLayout={(e) => setTrackW(e.nativeEvent.layout.width)} {...responder.panHandlers}
        accessible accessibilityRole="adjustable" accessibilityLabel="Índice UV simulado"
        accessibilityValue={{ min: 0, max: SLIDER_MAX, now: shown, text: `UV ${shown.toFixed(1)}, ${LIGHT_ES[lvl.light]}` }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === "increment" ? 0.5 : -0.5)}
        style={s.trackWrap}
      >
        <View style={s.track} pointerEvents="none">
          <View style={{ flex: 3, backgroundColor: LIGHT_BAR.green }} />
          <View style={{ flex: 3, backgroundColor: LIGHT_BAR.yellow }} />
          <View style={{ flex: 8, backgroundColor: LIGHT_BAR.red }} />
        </View>
        {trackW > 0 && <View pointerEvents="none" style={[s.thumb, { left: sliderX(shown, trackW) - THUMB / 2 }]} />}
      </View>
      <View style={s.scale} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {[0, 3, 6, 8, 11, 14].map((n) => <Text key={n} style={[s.tick, { color: p.muted, fontFamily: FONT.regular }]}>{n}</Text>)}
      </View>

      <View style={s.chips}>
        {PRESETS.map((x) => {
          const on = Math.abs(shown - x.uvi) < 0.05;
          return (
            <Pressable key={x.label} accessibilityRole="button" onPress={() => { setTouched(true); setUvi(x.uvi); }}
              style={[s.chip, { backgroundColor: on ? WINE[700] : p.soft, borderColor: on ? WINE[700] : p.line }]}>
              <Text style={{ color: on ? "#fff" : p.muted, fontSize: 12.5, fontFamily: FONT.bold }}>{`${x.label} · ${x.uvi}`}</Text>
            </Pressable>
          );
        })}
        {liveUvi !== null && (
          <Pressable accessibilityRole="button" onPress={() => setTouched(false)} style={[s.chip, { backgroundColor: p.soft, borderColor: p.line, flexDirection: "row", gap: 6 }]}>
            <ResetIcon size={13} color={p.muted} />
            <Text style={{ color: p.muted, fontSize: 12.5, fontFamily: FONT.bold }}>UV real ahora</Text>
          </Pressable>
        )}
      </View>

      <Text style={[s.h4, { color: p.brand, fontFamily: FONT.black }]}>QUÉ RECOMIENDA LA OMS</Text>
      <Text style={{ color: p.text, fontSize: 16, lineHeight: 23, fontFamily: FONT.semi }}>{healthAdvice(shown)}</Text>

      <Text style={[s.h4, { color: p.brand, fontFamily: FONT.black }]}>MINUTOS HASTA QUEMARSE</Text>
      <View style={s.skins}>
        {SKINS.map((k) => {
          const m = minutesToBurn(shown, k);
          return (
            <View key={k} style={[s.skin, { borderColor: k === mySkin ? p.brand : p.line, backgroundColor: k === mySkin ? p.soft : p.card }]}
              accessible accessibilityLabel={`Piel tipo ${k}: ${m === null ? "sin riesgo" : `${m} minutos`}`}>
              <Text style={[s.skinT, { color: p.muted, fontFamily: FONT.bold }]}>{`TIPO ${k}`}</Text>
              <Text style={{ color: WINE[800], fontSize: 24, fontFamily: FONT.display }}>{m === null ? "—" : m}</Text>
              <Text style={{ color: p.muted, fontSize: 10, fontFamily: FONT.regular }}>{m === null ? "sin riesgo" : "min"}</Text>
            </View>
          );
        })}
      </View>
      <Text style={{ color: p.muted, fontSize: 12.5, lineHeight: 18, fontFamily: FONT.regular }}>
        Simulación educativa calculada en su teléfono: no es una lectura real ni un consejo médico.
      </Text>
    </Card>
  );
}

const s = StyleSheet.create({
  stage: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18 },
  read: { alignItems: "flex-start" },
  uvi: { color: WINE[800], fontSize: 72, lineHeight: 76 },
  pill: { paddingHorizontal: 12, paddingVertical: 3, borderRadius: 999, marginBottom: 4 },
  word: { fontSize: 22, letterSpacing: 2 },
  label: { textAlign: "center", fontSize: 15, marginTop: 4 },
  trackWrap: { height: 44, justifyContent: "center" },
  track: { height: 16, borderRadius: 8, overflow: "hidden", flexDirection: "row" },
  thumb: { position: "absolute", width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: "#fff", borderWidth: 4, borderColor: WINE[700], top: 5, shadowColor: "#2B0A16", shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 5 },
  scale: { flexDirection: "row", justifyContent: "space-between", marginTop: -6 },
  tick: { fontSize: 11 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
  chip: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7, alignItems: "center", minHeight: 36, justifyContent: "center" },
  h4: { fontSize: 12, letterSpacing: 2, marginTop: 6 },
  skins: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  skin: { width: "30.5%", flexGrow: 1, alignItems: "center", borderWidth: 1.5, borderRadius: 14, paddingVertical: 8 },
  skinT: { fontSize: 10, letterSpacing: 1 },
});
