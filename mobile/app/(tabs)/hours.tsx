import { useMemo, useRef, useState } from "react";
import { PanResponder, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import HourStrip, { CHART_H, CHART_W, PAD_L, PAD_R, daylight } from "../../src/components/HourStrip";
import { Body, Button, Card, Chip, H2, Screen, ScreenHeader } from "../../src/components/ui";
import { classify, LIGHT_ES } from "../../src/domain/classification";
import { minutesToBurn } from "../../src/domain/exposure";
import { ageLabel } from "../../src/domain/nowState";
import { buildWindows, greenWindows } from "../../src/domain/planner";
import { columnAt } from "../../src/domain/sun";
import { ecuadorLocalIso, minutesBetween } from "../../src/domain/time";
import { useApp } from "../../src/state/AppState";
import { FONT, LIGHT_BAR, WINE, usePalette } from "../../src/theme";

export default function HoursScreen() {
  const app = useApp();
  const p = usePalette();
  const router = useRouter();
  const today = ecuadorLocalIso(app.nowMs).slice(0, 10);
  const nowHour = Number(ecuadorLocalIso(app.nowMs).slice(11, 13));
  // Only today's hours: a cache from another day must not be presented as today's forecast.
  const hours = (app.forecast?.data.hours ?? []).filter((h) => h.time.startsWith(today));
  const windows = buildWindows(hours);
  const endsAfterNow = (w: { end: string }) => Number(w.end.slice(0, 2)) > nowHour;
  const upcomingGreen = greenWindows(windows).filter(endsAfterNow);
  const sunIsOver = !windows.some(endsAfterNow); // no daylight window left today
  const shown = daylight(hours);

  const [sel, setSel] = useState<number | null>(null);
  const [w, setW] = useState(0);
  const wRef = useRef(0);
  wRef.current = w;
  const scrub = useMemo(() => {
    const pick = (x: number) => setSel(columnAt(x, wRef.current, shown.length, (PAD_L / CHART_W) * wRef.current, (PAD_R / CHART_W) * wRef.current));
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > Math.abs(g.dy), // let vertical swipes scroll the page
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => pick(e.nativeEvent.locationX),
      onPanResponderMove: (e) => pick(e.nativeEvent.locationX),
    });
  }, [shown.length]);

  const nowIdx = shown.findIndex((h) => Number(h.time.slice(11, 13)) === nowHour);
  const idx = Math.min(Math.max(sel ?? nowIdx, 0), Math.max(0, shown.length - 1));
  const cur = shown[idx];
  const curLvl = cur ? classify(cur.uvi) : null;
  const skin = app.profile.skinType ?? 3;
  const burn = cur ? minutesToBurn(cur.uvi, skin) : null;

  return (
    <Screen>
      <ScreenHeader label="HORAS" title="Mejores horas para el sol" lead="El UV cambia durante el día. Elija cuándo trabajar al aire libre." />
      {hours.length === 0 ? (
        <Card>
          <Body>No hay un pronóstico guardado para hoy. Conéctese a internet para descargarlo.</Body>
          <Button label="Consultar por SMS (HORA)" onPress={() => router.push("/sms")} />
        </Card>
      ) : (
        <>
          {app.forecast && (
            <Chip tone={app.online === false ? "warn" : "neutral"} label={`Pronóstico descargado ${ageLabel(minutesBetween(app.forecast.fetchedAt, app.nowMs))}`} />
          )}

          <Card>
            <H2>UV por hora</H2>
            <Body muted small>Deslice el dedo sobre las barras</Body>
            {cur && curLvl && (
              <View style={[s.readout, { backgroundColor: p.soft, borderColor: p.line }]} accessibilityLiveRegion="polite" accessible
                accessibilityLabel={`${cur.time.slice(11, 16)}, UV ${cur.uvi.toFixed(1)}, ${LIGHT_ES[curLvl.light]}. ${burn === null ? "Sin riesgo de quemadura" : `${burn} minutos para quemarse, piel tipo ${skin}`}`}>
                <Text style={{ fontFamily: FONT.display, fontSize: 24, color: WINE[800] }}>{cur.time.slice(11, 16)}</Text>
                <Text style={{ fontFamily: FONT.black, color: p.text }}>{`UV ${cur.uvi.toFixed(1)}`}</Text>
                <View style={[s.light, { backgroundColor: LIGHT_BAR[curLvl.light] }]}>
                  <Text style={{ color: curLvl.light === "yellow" ? "#1A1A1A" : "#fff", fontFamily: FONT.black, fontSize: 12 }}>{LIGHT_ES[curLvl.light]}</Text>
                </View>
                <Text style={{ fontFamily: FONT.regular, color: p.muted, fontSize: 13 }}>
                  {burn === null ? "sin riesgo de quemadura" : `${burn} min a quemarse · piel ${skin}`}
                </Text>
              </View>
            )}
            <View style={{ width: "100%", aspectRatio: CHART_W / CHART_H }} onLayout={(e) => setW(e.nativeEvent.layout.width)} {...scrub.panHandlers}>
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <HourStrip hours={hours} nowHour={nowHour} selected={sel === null ? null : idx} />
              </View>
            </View>
            <Body muted small>Colores: verde 0–2, amarillo 3–5, rojo 6 o más. Marcador: hora actual; barras claras: horas ya pasadas.</Body>
          </Card>

          <Card>
            <H2>Para trabajar al aire libre</H2>
            {upcomingGreen.length ? (
              upcomingGreen.map((x) => (
                <View key={x.start} style={s.win}>
                  <View style={[s.dot, { backgroundColor: LIGHT_BAR.green }]} />
                  <Body><Text style={{ fontFamily: FONT.black }}>{`${x.start}–${x.end}`}</Text>  <Text style={{ color: p.muted, fontSize: 13 }}>{`UV máx. ${x.peak_uvi.toFixed(1)}`}</Text></Body>
                </View>
              ))
            ) : sunIsOver ? (
              <Body>El sol de hoy ya terminó. Mañana vuelva a revisar las mejores horas.</Body>
            ) : (
              <Body>No quedan horas verdes hoy: use protección completa.</Body>
            )}

            <Text style={[s.h4, { color: p.brand, fontFamily: FONT.black }]}>TODAS LAS FRANJAS</Text>
            <View style={[s.daybar, { backgroundColor: "#F1E4EA" }]} accessibilityLabel="Franjas del día por color" accessible>
              {windows.map((x) => {
                const a = Number(x.start.slice(0, 2)), b = Number(x.end.slice(0, 2));
                return <View key={x.start + x.light} style={{ position: "absolute", top: 0, bottom: 0, left: `${((a - 5) / 15) * 100}%`, width: `${((b - a) / 15) * 100}%`, backgroundColor: LIGHT_BAR[x.light] }} />;
              })}
              <View style={[s.now, { left: `${Math.min(100, Math.max(0, ((nowHour - 5) / 15) * 100))}%` }]} />
            </View>
            {windows.map((x) => (
              <View key={x.start + x.light} style={s.win}>
                <View style={[s.dot, { backgroundColor: LIGHT_BAR[x.light] }]} />
                <Body>
                  {`${x.start}–${x.end}: `}<Text style={{ fontFamily: FONT.black }}>{LIGHT_ES[x.light]}</Text>
                  <Text style={{ color: p.muted, fontSize: 13 }}>{`  UV máx. ${x.peak_uvi.toFixed(1)}`}</Text>
                </Body>
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  readout: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: 14, padding: 10 },
  light: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 99 },
  win: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 13, height: 13, borderRadius: 7 },
  h4: { fontSize: 12, letterSpacing: 2, marginTop: 10 },
  daybar: { height: 20, borderRadius: 10, overflow: "hidden", marginVertical: 4 },
  now: { position: "absolute", top: 0, bottom: 0, width: 3, backgroundColor: "#2A1220" },
});
