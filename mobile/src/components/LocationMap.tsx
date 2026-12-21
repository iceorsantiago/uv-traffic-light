import { useState } from "react";
import { Pressable } from "react-native";
import { useRouter } from "expo-router";
import { Image, StyleSheet, Text, View } from "react-native";
import { classify, LIGHT_ES } from "../domain/classification";
import { CAMPUS, placeLabel } from "../domain/places";
import { buildTileMap, distanceKm, formatKm, OSM_ATTRIBUTION } from "../domain/tiles";
import { useApp } from "../state/AppState";
import { FONT, LAMP_ON, WINE } from "../theme";
import { LocateIcon } from "./Icons";
import { Body, Button, Card, Chip, H2 } from "./ui";

const MAP_H = 260;
const ZOOM = 13;
// OpenStreetMap's tile policy asks apps to identify themselves.
const TILE_HEADERS = { "User-Agent": "UVWillak/0.1 (Ideaton Yachay Tech)" };

const STATUS_TEXT: Record<string, string> = {
  locating: "Buscando tu ubicación…",
  denied: "Sin permiso de ubicación. Puedes activarlo en los ajustes del teléfono; mientras tanto se muestra el campus.",
  unavailable: "No se pudo obtener la ubicación (¿GPS apagado o sin señal?). Se muestra el último lugar conocido o el campus.",
  outside: "Estás fuera de la zona de servicio (Ecuador continental). Se muestra el UV del campus.",
};

/** Map + optional GPS: where the reading comes from, and a switch to use the phone's position instead of the campus. */
export default function LocationMap() {
  const { gps, setGpsEnabled, locate, refreshing, now, current } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(0);
  const useGps = gps.enabled && gps.fix !== null && gps.status !== "outside" && gps.status !== "locating";
  const center = useGps && gps.fix ? { lat: gps.fix.lat, lon: gps.fix.lon } : CAMPUS;
  const map = buildTileMap(center.lat, center.lon, ZOOM);
  const level = now.kind === "unavailable" ? null : classify(now.uvi);
  const color = level ? LAMP_ON[level.light] : WINE[500];
  const campus = map.project(CAMPUS.lat, CAMPUS.lon);
  const me = useGps && gps.fix ? map.project(gps.fix.lat, gps.fix.lon) : null;
  const inView = (p: { x: number; y: number }) => p.x > 0 && p.y > 0 && p.x < map.width && p.y < map.height;
  const km = useGps && gps.fix ? distanceKm(CAMPUS.lat, CAMPUS.lon, gps.fix.lat, gps.fix.lon) : null;
  const cell = current?.data.cell;

  async function toggle() {
    setBusy(true);
    try { await setGpsEnabled(!gps.enabled); } finally { setBusy(false); }
  }

  return (
    <Card>
      <H2>Mapa y ubicación</H2>
      <View style={[s.frame, { height: MAP_H }]} accessible accessibilityLabel={useGps ? "Mapa con tu ubicación y el campus" : "Mapa del campus de Yachay Tech"}>
        {/* Canvas of 3x3 tiles centred on the point of interest; the frame crops it. */}
        <View style={{ position: "absolute", width: map.width, height: map.height, left: "50%", top: MAP_H / 2, marginLeft: -map.width / 2, marginTop: -map.height / 2 }}>
          {map.tiles.map((t) => (
            <Image
              key={t.key}
              source={{ uri: t.url, headers: TILE_HEADERS }}
              style={{ position: "absolute", left: t.left, top: t.top, width: 256, height: 256, backgroundColor: "#E7DDE1" }}
              onError={() => setFailed((n) => n + 1)}
            />
          ))}
          {inView(campus) && (
            <View style={[s.pin, { left: campus.x - 13, top: campus.y - 13, backgroundColor: color }]}>
              <Text style={s.pinText}>UV</Text>
            </View>
          )}
          {me && inView(me) && <View style={[s.me, { left: me.x - 9, top: me.y - 9 }]} />}
        </View>
        <Pressable style={s.locateFab} onPress={() => { void locate(); }} disabled={refreshing} accessibilityRole="button" accessibilityLabel="Ubicarme ahora">
          <LocateIcon color={WINE[700]} size={22} />
        </Pressable>
        <Text style={s.attr}>{OSM_ATTRIBUTION}</Text>
      </View>
      {failed > 4 && <Body muted small>El mapa necesita internet para cargar. El UV y el semáforo siguen funcionando sin conexión.</Body>}

      <Body>
        {km !== null && km <= 1.5
          ? "Estás en el campus de Yachay Tech."
          : km !== null
          ? `Estás a ${formatKm(km)} del campus. UV de tu zona${cell ? ` (celda ${cell.lat.toFixed(1)}, ${cell.lon.toFixed(1)})` : ""}.`
          : "Mostrando el punto de referencia del campus de Yachay Tech / Urcuquí."}
      </Body>
      {level && now.kind !== "unavailable" && <Chip label={`UV ${now.uvi.toFixed(1)} · ${LIGHT_ES[level.light]}`} />}
      {STATUS_TEXT[gps.status] ? <Body small style={{ fontWeight: "700" }}>{STATUS_TEXT[gps.status]}</Body> : null}

      <Button variant="light" label="Abrir mapa en vivo" onPress={() => router.push("/map")} />
      <Button
        variant={gps.enabled ? "ghost" : "primary"}
        disabled={busy}
        label={busy ? "Un momento…" : gps.enabled ? "Dejar de usar mi ubicación" : "Usar mi ubicación (GPS)"}
        onPress={() => { void toggle(); }}
      />
      <Body muted small>
        Opcional. Solo se envían coordenadas redondeadas a una celda de unos 11 km, se guardan únicamente en este teléfono y el
        seguimiento funciona solo con la app abierta.
      </Body>
    </Card>
  );
}

const s = StyleSheet.create({
  frame: { borderRadius: 16, overflow: "hidden", backgroundColor: "#E7DDE1", borderWidth: StyleSheet.hairlineWidth, borderColor: "#D9C6CE" },
  pin: { position: "absolute", width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "#fff" },
  pinText: { color: "#fff", fontSize: 9, fontFamily: FONT.black },
  me: { position: "absolute", width: 18, height: 18, borderRadius: 9, backgroundColor: "#1A73E8", borderWidth: 3, borderColor: "#fff" },
  locateFab: { position: "absolute", right: 10, top: 10, width: 42, height: 42, borderRadius: 21, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", elevation: 3, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  attr: { position: "absolute", right: 6, bottom: 4, fontSize: 10, color: "#333", backgroundColor: "rgba(255,255,255,0.75)", paddingHorizontal: 4, borderRadius: 4 },
});
