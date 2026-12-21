import { useCallback, useEffect, useRef, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LocateIcon } from "../src/components/Icons";
import { Body, Button } from "../src/components/ui";
import { CAMPUS, placeLabel } from "../src/domain/places";
import { ecuadorClock } from "../src/domain/time";
import { buildTileMap, distanceKm, formatKm, metersPerPixel, OSM_ATTRIBUTION, TILE_PX } from "../src/domain/tiles";
import { LocationError, requestFix, watchLive, type Fix } from "../src/location";
import { useApp } from "../src/state/AppState";
import { FONT, WINE } from "../src/theme";

const TILE_HEADERS = { "User-Agent": "UVWillak/0.1 (Ideaton Yachay Tech)" };
const MIN_ZOOM = 11;
const MAX_ZOOM = 18;
const TRAIL_MAX = 80;

/** Live map: follows the phone in real time (a position every few metres), draws the trail and the accuracy circle. */
export default function LiveMap() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { gps, setGpsEnabled } = useApp();
  const [fix, setFix] = useState<Fix | null>(null);
  const [trail, setTrail] = useState<Fix[]>([]);
  const [zoom, setZoom] = useState(16);
  const [status, setStatus] = useState<"starting" | "live" | "denied" | "unavailable">("starting");
  const stop = useRef<(() => void) | null>(null);

  const onFix = useCallback((f: Fix) => {
    setFix(f);
    setStatus("live");
    // The same position can arrive twice (cached + live): skip it so the trail has no duplicates.
    setTrail((t) => {
      const last = t[t.length - 1];
      if (last && last.lat === f.lat && last.lon === f.lon) return t;
      return [...t.slice(-(TRAIL_MAX - 1)), f];
    });
  }, []);

  const start = useCallback(async () => {
    stop.current?.();
    stop.current = null;
    setStatus("starting");
    try {
      onFix(await requestFix({ precise: true }));
      stop.current = await watchLive(onFix);
    } catch (e) {
      setStatus(e instanceof LocationError ? e.code : "unavailable");
    }
  }, [onFix]);

  useEffect(() => {
    void start();
    return () => { stop.current?.(); stop.current = null; };
  }, [start]);

  const mapH = Math.max(280, Math.round(height * 0.5));
  const cols = Math.ceil(width / TILE_PX) + 2;
  const rows = Math.ceil(mapH / TILE_PX) + 2;
  const center = fix ?? CAMPUS;
  const map = buildTileMap(center.lat, center.lon, zoom, cols, rows);
  const mpp = metersPerPixel(center.lat, zoom);
  const campus = map.project(CAMPUS.lat, CAMPUS.lon);
  const me = fix ? map.project(fix.lat, fix.lon) : null;
  const accPx = fix?.accuracy ? Math.min(160, Math.max(8, fix.accuracy / mpp)) : 0;
  const km = fix ? distanceKm(CAMPUS.lat, CAMPUS.lon, fix.lat, fix.lon) : null;
  const kmh = fix?.speed != null && fix.speed >= 0 ? fix.speed * 3.6 : null;
  const inView = (p: { x: number; y: number }) => p.x > 0 && p.y > 0 && p.x < map.width && p.y < map.height;

  return (
    <View style={{ flex: 1, backgroundColor: "#FAF5F7" }}>
      <View style={[s.frame, { height: mapH }]} accessible accessibilityLabel="Mapa en vivo con tu posición">
        <View style={{ position: "absolute", width: map.width, height: map.height, left: "50%", top: mapH / 2, marginLeft: -map.width / 2, marginTop: -map.height / 2 }}>
          {map.tiles.map((t) => (
            <Image key={t.key} source={{ uri: t.url, headers: TILE_HEADERS }} style={{ position: "absolute", left: t.left, top: t.top, width: TILE_PX, height: TILE_PX, backgroundColor: "#E7DDE1" }} />
          ))}
          {inView(campus) && (
            <View style={[s.campus, { left: campus.x - 12, top: campus.y - 12 }]}><Text style={s.campusText}>UV</Text></View>
          )}
          {trail.slice(0, -1).map((p, i) => {
            const q = map.project(p.lat, p.lon);
            return inView(q) ? <View key={i} style={[s.trail, { left: q.x - 3, top: q.y - 3 }]} /> : null;
          })}
          {me && inView(me) && accPx > 0 && (
            <View style={[s.accuracy, { left: me.x - accPx, top: me.y - accPx, width: accPx * 2, height: accPx * 2, borderRadius: accPx }]} />
          )}
          {me && inView(me) && <View style={[s.me, { left: me.x - 10, top: me.y - 10 }]} />}
        </View>

        <View style={s.zoomCol}>
          <Pressable style={s.round} onPress={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))} accessibilityRole="button" accessibilityLabel="Acercar"><Text style={s.roundText}>+</Text></Pressable>
          <Pressable style={s.round} onPress={() => setZoom((z) => Math.max(MIN_ZOOM, z - 1))} accessibilityRole="button" accessibilityLabel="Alejar"><Text style={s.roundText}>−</Text></Pressable>
          <Pressable style={s.round} onPress={() => { void start(); }} accessibilityRole="button" accessibilityLabel="Ubicarme ahora"><LocateIcon color={WINE[700]} size={22} /></Pressable>
        </View>
        <Text style={s.attr}>{OSM_ATTRIBUTION}</Text>
      </View>

      <View style={[s.panel, { paddingBottom: 14 + insets.bottom }]}>
        {status === "starting" && <Body>Buscando tu posición…</Body>}
        {status === "denied" && <Body style={{ fontWeight: "700" }}>Sin permiso de ubicación. Actívalo en los ajustes del teléfono y toca el botón de ubicar.</Body>}
        {status === "unavailable" && <Body style={{ fontWeight: "700" }}>No hay señal GPS. Sal a un lugar abierto y toca el botón de ubicar.</Body>}
        {fix && (
          <>
            <Text style={[s.place, { fontFamily: FONT.black }]}>{placeLabel(fix.lat, fix.lon).replace(" (GPS)", "")}</Text>
            <View style={s.row}>
              <Stat label="Latitud" value={fix.lat.toFixed(5)} />
              <Stat label="Longitud" value={fix.lon.toFixed(5)} />
              <Stat label="Precisión" value={fix.accuracy != null ? `±${Math.round(fix.accuracy)} m` : "—"} />
            </View>
            <View style={s.row}>
              <Stat label="Velocidad" value={kmh != null ? `${kmh.toFixed(1)} km/h` : "—"} />
              <Stat label="Al campus" value={km != null ? formatKm(km) : "—"} />
              <Stat label="Posición de" value={ecuadorClock(fix.at, true)} />
            </View>
          </>
        )}
        {!gps.enabled && fix && (
          <Button variant="ghost" label="Usar mi ubicación para el UV" onPress={() => { void setGpsEnabled(true); }} />
        )}
        <Body muted small>
          Seguimiento en tiempo real solo mientras esta pantalla está abierta; el rastro vive en el teléfono y no se envía. Zoom {zoom} · {mpp.toFixed(1)} m por píxel.
        </Body>
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={[s.statLabel, { fontFamily: FONT.regular }]}>{label}</Text>
      <Text style={[s.statValue, { fontFamily: FONT.bold }]}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  frame: { overflow: "hidden", backgroundColor: "#E7DDE1" },
  campus: { position: "absolute", width: 24, height: 24, borderRadius: 12, backgroundColor: WINE[700], alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "#fff" },
  campusText: { color: "#fff", fontSize: 8, fontFamily: FONT.black },
  me: { position: "absolute", width: 20, height: 20, borderRadius: 10, backgroundColor: "#1A73E8", borderWidth: 3, borderColor: "#fff" },
  accuracy: { position: "absolute", backgroundColor: "rgba(26,115,232,0.16)", borderWidth: 1, borderColor: "rgba(26,115,232,0.5)" },
  trail: { position: "absolute", width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(26,115,232,0.55)" },
  zoomCol: { position: "absolute", right: 12, top: 12, gap: 10 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", elevation: 3, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  roundText: { fontSize: 26, color: WINE[700], fontFamily: FONT.bold, lineHeight: 30 },
  attr: { position: "absolute", left: 6, bottom: 4, fontSize: 10, color: "#333", backgroundColor: "rgba(255,255,255,0.75)", paddingHorizontal: 4, borderRadius: 4 },
  panel: { flex: 1, padding: 16, gap: 10 },
  place: { fontSize: 22, color: "#2A1220" },
  row: { flexDirection: "row", gap: 8 },
  statLabel: { fontSize: 11, color: "#6B5360" },
  statValue: { fontSize: 15, color: "#2A1220" },
});
