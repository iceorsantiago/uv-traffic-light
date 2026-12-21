import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import HeroScene from "../art/HeroScene";
import { actionLine } from "../domain/advice";
import { classify, LIGHTS, type Light } from "../domain/classification";
import { minutesToBurn } from "../domain/exposure";
import { ageLabel } from "../domain/nowState";
import { placeLabel } from "../domain/places";
import { ecuadorClock } from "../domain/time";
import { useCountUp } from "../hooks/useCountUp";
import { useApp } from "../state/AppState";
import { FONT, GOLD, LAMP_ON, WINE } from "../theme";
import { LocateIcon } from "./Icons";
import WhoBar from "./WhoBar";

/**
 * Phone home screen (H-01, H-02): the sun, the number, the risk word and ONE action line, all visible without
 * scrolling. The brand is in the top bar, so there is no big wordmark, paragraph or sources strip here.
 */
export default function Hero({ minHeight }: { minHeight?: number }) {
  const { now, nowMs, profile, hydrated, gps, lastSyncAt, locate, refreshing } = useApp();
  // Own 10 s tick so the clock stays right between the app's 30 s state ticks.
  const [clockMs, setClockMs] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setClockMs(Date.now()), 10_000);
    return () => clearInterval(t);
  }, []);
  const usingGps = gps.enabled && gps.status === "ok";
  const hasData = now.kind !== "unavailable";
  const uvi = hasData ? now.uvi : null;
  const lvl = uvi === null ? null : classify(uvi);
  const light: Light = lvl?.light ?? "green";
  const skin = profile.skinType ?? 3;
  const burn = uvi === null ? null : minutesToBurn(uvi, skin);
  const uviShown = useCountUp(uvi, 1);

  // How the number was obtained: never show a UV without saying so (safety rule).
  const status =
    now.kind === "live"
      ? now.serverStale
        ? { label: "NO ACTUAL · el servidor usó su última lectura", warn: true }
        : { label: `ESTIMADO PARA ESTA HORA · ${ageLabel(now.ageMin)}`, warn: false }
      : now.kind === "estimated"
        ? { label: `ESTIMADO · sin conexión · sincronizado ${ageLabel(now.ageMin)}`, warn: true }
        : now.kind === "cached"
          ? { label: `ÚLTIMA LECTURA · ${ageLabel(now.ageMin)}`, warn: true }
          : { label: hydrated ? "SIN DATOS GUARDADOS" : "CONECTANDO…", warn: true };

  return (
    <LinearGradient colors={[WINE[900], WINE[800], WINE[950]]} locations={[0, 0.45, 1]} style={[s.hero, minHeight ? { minHeight, justifyContent: "space-between" } : null]}>
      <View style={s.glow} pointerEvents="none" />
      <View style={s.headRow}>
        <View style={s.pill}>
          <View style={s.pillDot} />
          <Text style={[s.pillText, { fontFamily: FONT.semi }]}>{usingGps && gps.fix ? placeLabel(gps.fix.lat, gps.fix.lon) : "Yachay Tech · Urcuquí"}</Text>
        </View>
        <View style={s.clock} accessible accessibilityLabel={`Hora en Ecuador ${ecuadorClock(clockMs)}`}>
          <Text style={[s.clockTime, { fontFamily: FONT.bold }]}>{ecuadorClock(clockMs)}</Text>
          <Text style={[s.clockLabel, { fontFamily: FONT.regular }]}>hora Ecuador</Text>
        </View>
        <Pressable style={s.locate} onPress={() => { void locate(); }} disabled={refreshing} hitSlop={8} accessibilityRole="button" accessibilityLabel="Ubicarme ahora" accessibilityState={{ disabled: refreshing }}>
          <LocateIcon color="#fff" size={20} />
        </Pressable>
      </View>

      <View style={s.sceneSlot}>
        <HeroScene uvi={uvi} light={light} nowMs={nowMs} compact fill={!!minHeight} />
      </View>

      <View
        style={s.risk}
        accessible
        accessibilityLabel={
          lvl && uvi !== null
            ? `Riesgo UV ahora: índice ${uvi.toFixed(1)}, ${LIGHTS[light].es}, nivel ${lvl.name}. ${actionLine(uvi)}`
            : `Sin lectura. ${status.label}`
        }
      >
        <View style={s.top}>
          <Text style={[s.uvi, { fontFamily: FONT.display }]}>{uvi === null ? "--" : uviShown}</Text>
          <View style={s.textCol}>
            <Text style={[s.word, { color: lvl ? LAMP_ON[light] : "rgba(255,255,255,0.7)", fontFamily: FONT.black, fontSize: lvl ? 30 : 18 }]}>
              {lvl ? LIGHTS[light].es : "SIN LECTURA"}
            </Text>
            {lvl && (
              <View style={[s.level, { backgroundColor: lvl.hex }]}>
                <Text style={{ color: lvl.key === "moderate" ? "#1A1A1A" : "#fff", fontFamily: FONT.black, fontSize: 12 }}>{lvl.name}</Text>
              </View>
            )}
          </View>
        </View>
        <Text style={[s.action, { fontFamily: FONT.bold }]}>{uvi === null ? "Esperando una lectura confiable del UV." : actionLine(uvi)}</Text>
        <View style={s.meta}>
          <View style={[s.chip, status.warn && { backgroundColor: GOLD }]}>
            <Text style={{ fontFamily: FONT.black, fontSize: 11, color: status.warn ? "#3A2600" : "#fff" }}>{status.label}</Text>
          </View>
          {uvi !== null && (
            <Text style={[s.metaText, { fontFamily: FONT.regular }]}>
              {burn === null ? "Sin riesgo de quemadura ahora" : `≈ ${burn} min a quemarse · piel tipo ${skin}`}
            </Text>
          )}
        </View>
        {lastSyncAt !== null && (
          <Text style={[s.metaText, { fontFamily: FONT.regular }]}>Actualizado a las {ecuadorClock(lastSyncAt, true)}</Text>
        )}
        {uvi !== null && <WhoBar uvi={uvi} compact />}
      </View>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  hero: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 22, gap: 12, overflow: "hidden", borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  sceneSlot: { flex: 1 },
  glow: { position: "absolute", left: "-10%", right: "-10%", top: "20%", height: 260, borderRadius: 200, backgroundColor: "rgba(226,123,163,0.18)" },
  headRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  clock: { alignItems: "flex-start" },
  locate: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.16)", borderColor: "rgba(255,255,255,0.28)", borderWidth: 1 },
  clockTime: { color: "#fff", fontSize: 14, lineHeight: 16 },
  clockLabel: { color: "rgba(255,255,255,0.65)", fontSize: 9, lineHeight: 11 },
  pill: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(255,255,255,0.12)", borderColor: "rgba(255,255,255,0.28)", borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  pillDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: GOLD },
  pillText: { color: "#fff", fontSize: 12.5 },
  risk: { borderRadius: 22, padding: 16, backgroundColor: "rgba(255,255,255,0.10)", borderColor: "rgba(255,255,255,0.22)", borderWidth: 1 },
  top: { flexDirection: "row", alignItems: "center", gap: 16 },
  uvi: { color: "#fff", fontSize: 72, lineHeight: 76 },
  textCol: { gap: 6, alignItems: "flex-start" },
  word: { letterSpacing: 2.5 },
  level: { paddingHorizontal: 12, paddingVertical: 3, borderRadius: 999 },
  action: { color: "#fff", fontSize: 17, lineHeight: 23, marginTop: 10 },
  meta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 10, marginBottom: 6 },
  chip: { backgroundColor: "rgba(255,255,255,0.16)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  metaText: { color: "rgba(255,255,255,0.78)", fontSize: 13 },
});
