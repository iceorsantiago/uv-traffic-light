import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, PanResponder, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import Svg, { Path } from "react-native-svg";
import { classify, LIGHT_ES, type Light } from "../domain/classification";
import { sunPosition } from "../domain/sun";
import { FONT } from "../theme";
import Island, { Cloud } from "./Island";
import { Hat, Meter, Sprout, Sunglasses, Sunscreen } from "./Orbiters";
import Sun from "./Sun";
import { useReduceMotion } from "./useReduceMotion";

interface OrbiterDef {
  id: string;
  pos: { left?: `${number}%`; right?: `${number}%`; top: `${number}%`; width: `${number}%` };
  float: { x: number; y: number; rot: number; ms: number; delay: number };
  node: (uvi: number) => ReactNode;
  tip: (uvi: number) => string;
  label: string;
}

const ORBITERS: OrbiterDef[] = [
  { id: "meter", label: "Medidor UV", pos: { left: "3%", top: "6%", width: "17%" }, float: { x: 9, y: 12, rot: -6, ms: 7000, delay: 0 },
    node: (u) => <Meter uvi={u} />, tip: (u) => `Medidor: el índice UV ahora es ${u.toFixed(1)}.` },
  { id: "sunscreen", label: "Protector solar", pos: { right: "6%", top: "13%", width: "14%" }, float: { x: 11, y: 14, rot: 7, ms: 8500, delay: 900 },
    node: () => <Sunscreen />, tip: () => "Protector FPS 30+ (50+ si el UV es muy alto). Reaplique cada 2 horas." },
  { id: "glasses", label: "Lentes", pos: { left: "27%", top: "38%", width: "15%" }, float: { x: 10, y: 11, rot: -4, ms: 10000, delay: 1800 },
    node: () => <Sunglasses />, tip: () => "Lentes con filtro UV: el sol también daña los ojos." },
  { id: "hat", label: "Sombrero", pos: { right: "22%", top: "3%", width: "15%" }, float: { x: 8, y: 13, rot: 5, ms: 9000, delay: 2600 },
    node: () => <Hat />, tip: () => "Sombrero de ala ancha: protege rostro, orejas y nuca." },
  { id: "sprout", label: "Cultivo", pos: { right: "1%", top: "44%", width: "13%" }, float: { x: 7, y: 10, rot: -5, ms: 8000, delay: 3400 },
    node: () => <Sprout />, tip: () => "Cultivos: planifique labores y riego fuera de las horas pico." },
];

const CLOUDS: { pos: { left?: `${number}%`; right?: `${number}%`; bottom: `${number}%`; width: `${number}%` }; drift: number; ms: number }[] = [
  { pos: { left: "-3%", bottom: "12%", width: "22%" }, drift: 26, ms: 9000 },
  { pos: { left: "14%", bottom: "3%", width: "25%" }, drift: 32, ms: 11000 },
  { pos: { left: "44%", bottom: "1%", width: "20%" }, drift: 24, ms: 10000 },
  { pos: { left: "64%", bottom: "5%", width: "25%" }, drift: 30, ms: 12000 },
  { pos: { right: "-3%", bottom: "14%", width: "21%" }, drift: 22, ms: 9500 },
];

const loop = (v: Animated.Value, from: number, to: number, ms: number, delay = 0) =>
  Animated.loop(Animated.sequence([
    Animated.delay(delay),
    Animated.timing(v, { toValue: to, duration: ms / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    Animated.timing(v, { toValue: from, duration: ms / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
  ]));

/** One floating object: gentle float on the inner layer, finger-drag with spring return on the outer. */
function Orbiter({ def, uvi, reduce, onTip }: { def: OrbiterDef; uvi: number; reduce: boolean; onTip: (text: string | null) => void }) {
  const pan = useRef(new Animated.ValueXY()).current;
  // `lift` shares one transform with `pan`, which is JS-driven (it follows the finger). Mixing a native-driven value in the
  // same node makes React Native move the whole view to the native thread and the next JS animation fails with
  // "Attempting to run JS driven animation on animated node that has been moved to native". So both are JS-driven.
  const lift = useRef(new Animated.Value(1)).current;
  const fx = useRef(new Animated.Value(0)).current;
  const fy = useRef(new Animated.Value(0)).current;
  const uviRef = useRef(uvi);
  uviRef.current = uvi;

  useEffect(() => {
    if (reduce) return;
    const a = loop(fx, 0, 1, def.float.ms, def.float.delay);
    const b = loop(fy, 0, 1, def.float.ms * 0.8, def.float.delay);
    a.start(); b.start();
    return () => { a.stop(); b.stop(); };
  }, [reduce, def, fx, fy]);

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false, // keep the drag even if a scroll view wants the gesture
    onPanResponderGrant: () => {
      onTip(null);
      pan.stopAnimation();
      Animated.spring(lift, { toValue: 1.1, friction: 6, useNativeDriver: false }).start();
    },
    onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_e, g) => {
      Animated.spring(pan, { toValue: { x: 0, y: 0 }, friction: 4, tension: 70, useNativeDriver: false }).start();
      Animated.spring(lift, { toValue: 1, friction: 6, useNativeDriver: false }).start();
      if (Math.hypot(g.dx, g.dy) < 6) onTip(def.tip(uviRef.current)); // a tap, not a drag
    },
    onPanResponderTerminate: () => {
      Animated.spring(pan, { toValue: { x: 0, y: 0 }, friction: 4, useNativeDriver: false }).start();
      Animated.spring(lift, { toValue: 1, friction: 6, useNativeDriver: false }).start();
    },
  }), [def, pan, lift, onTip]);

  const tx = fx.interpolate({ inputRange: [0, 1], outputRange: [-def.float.x / 2, def.float.x / 2] });
  const ty = fy.interpolate({ inputRange: [0, 1], outputRange: [-def.float.y / 2, def.float.y / 2] });
  const rot = fx.interpolate({ inputRange: [0, 1], outputRange: [`${def.float.rot - 1.5}deg`, `${def.float.rot + 1.5}deg`] });

  return (
    <Animated.View
      {...responder.panHandlers}
      accessible accessibilityRole="button" accessibilityLabel={`${def.label}: ${def.tip(uvi)}`}
      accessibilityActions={[{ name: "activate" }]} onAccessibilityAction={() => onTip(def.tip(uvi))}
      style={[s.orbiter, def.pos, { aspectRatio: 1, transform: [{ translateX: pan.x }, { translateY: pan.y }, { scale: lift }] }]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: tx }, { translateY: ty }, { rotate: rot }] }]}>
        {def.node(uvi)}
      </Animated.View>
    </Animated.View>
  );
}

function CloudDrift({ cloud, reduce }: { cloud: (typeof CLOUDS)[number]; reduce: boolean }) {
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) return;
    const a = loop(x, 0, 1, cloud.ms);
    a.start();
    return () => a.stop();
  }, [reduce, cloud, x]);
  const tx = x.interpolate({ inputRange: [0, 1], outputRange: [-cloud.drift / 2, cloud.drift / 2] });
  return (
    <Animated.View style={[s.cloud, cloud.pos, { aspectRatio: 170 / 72, transform: [{ translateX: tx }] }]} pointerEvents="none">
      <Cloud />
    </Animated.View>
  );
}

const STARS: [number, number][] = [[0.18, 0.2], [0.3, 0.08], [0.7, 0.14], [0.82, 0.28], [0.56, 0.06], [0.9, 0.12]];

/** The sun follows the DEVICE clock (`nowMs`), the latitude and the date, so it keeps moving offline (S-01, S-02). */
export default function HeroScene({ uvi, light, nowMs, onSunPress, compact = false, fill = false }: { uvi: number | null; light: Light; nowMs: number; onSunPress?: () => void; compact?: boolean; fill?: boolean }) {
  const reduce = useReduceMotion();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [tip, setTip] = useState<string | null>(null);
  const tipOpacity = useRef(new Animated.Value(0)).current;
  const tipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const value = uvi ?? 0;
  const sun = sunPosition(nowMs);
  const night = !sun;

  // Sun glides to its new place on the arc when the time changes.
  const sunX = useRef(new Animated.Value(0)).current;
  const sunY = useRef(new Animated.Value(0)).current;
  const sunSize = size.w * 0.2;
  const [placed, setPlaced] = useState(false);
  useEffect(() => {
    if (!sun || !size.w) return;
    const toX = sun.x * size.w - sunSize / 2, toY = sun.y * size.h - sunSize / 2;
    if (!placed) {
      // First layout: put the sun exactly where it belongs (never visibly fly in from the corner).
      sunX.setValue(toX); sunY.setValue(toY); setPlaced(true);
      return;
    }
    Animated.parallel([
      Animated.timing(sunX, { toValue: toX, duration: reduce ? 0 : 1500, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(sunY, { toValue: toY, duration: reduce ? 0 : 1500, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [sun?.x, sun?.y, size.w, size.h, sunSize, reduce, sunX, sunY, placed]);

  const showTip = (text: string | null) => {
    if (tipTimer.current) clearTimeout(tipTimer.current);
    setTip((prev) => text ?? prev);
    Animated.timing(tipOpacity, { toValue: text ? 1 : 0, duration: 220, useNativeDriver: true }).start();
    if (text) tipTimer.current = setTimeout(() => showTip(null), 4500);
  };
  useEffect(() => () => { if (tipTimer.current) clearTimeout(tipTimer.current); }, []);

  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  return (
    <View style={[s.scene, compact && s.sceneCompact, fill && s.sceneFill]} onLayout={onLayout}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 100 70" preserveAspectRatio="none">
          <Path d="M8 66 Q50 -46 92 66" fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="0.4" strokeDasharray="0.6 1.6" strokeLinecap="round" />
        </Svg>
        {night && (
          <>
            <View style={[s.moon, { left: size.w * 0.16, top: size.h * 0.16, width: size.w * 0.15, height: size.w * 0.15 }]}>
              <Svg width="100%" height="100%" viewBox="0 0 100 100">
                <Path d="M62 6 A46 46 0 1 0 94 66 A38 38 0 1 1 62 6 Z" fill="#FFF3D0" />
              </Svg>
            </View>
            {STARS.map(([x, y], i) => <View key={i} style={[s.star, { left: x * size.w, top: y * size.h, opacity: 0.5 + (i % 3) * 0.2 }]} />)}
          </>
        )}
      </View>

      {sun && size.w > 0 && placed && (
        <Animated.View style={[s.sun, { width: sunSize, height: sunSize, transform: [{ translateX: sunX }, { translateY: sunY }] }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={uvi === null ? "Sol" : `Sol: índice UV ${uvi.toFixed(1)}, semáforo ${LIGHT_ES[light]}. Toque para ver el detalle`}
            onPress={() => { if (uvi !== null) showTip(`UV ${uvi.toFixed(1)} · ${LIGHT_ES[light]} · nivel ${classify(uvi).name}`); onSunPress?.(); }}
            style={StyleSheet.absoluteFill}
          >
            <Sun uvi={value} light={light} size={sunSize} />
          </Pressable>
          {uvi !== null && !compact && <View style={s.sunChip} pointerEvents="none"><Text style={[s.sunChipText, { fontFamily: FONT.black }]}>{`UV ${uvi.toFixed(1)}`}</Text></View>}
        </Animated.View>
      )}

      <View style={s.island} pointerEvents="none"><Island /></View>
      {CLOUDS.map((c, i) => <CloudDrift key={i} cloud={c} reduce={reduce} />)}
      {ORBITERS.map((o) => <Orbiter key={o.id} def={o} uvi={value} reduce={reduce} onTip={showTip} />)}

      <Animated.View style={[s.tip, { opacity: tipOpacity }]} pointerEvents="none" accessibilityLiveRegion="polite">
        <Text style={[s.tipText, { fontFamily: FONT.semi }]}>{tip ?? ""}</Text>
      </Animated.View>
      {!compact && (
        <Text style={[s.hint, { fontFamily: FONT.regular }]} accessibilityElementsHidden importantForAccessibility="no">
          Arrastre los objetos · toque para ver un consejo
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  scene: { width: "100%", aspectRatio: 800 / 600 },
  sceneCompact: { aspectRatio: 800 / 520 },
  // Home screen: the scene takes all the height the risk card leaves free; the island stays at the bottom and the sky grows.
  sceneFill: { aspectRatio: undefined, flex: 1, minHeight: 0 },
  island: { position: "absolute", left: "-5%", right: "-5%", bottom: "1%", aspectRatio: 800 / 470 },
  orbiter: { position: "absolute", zIndex: 4 },
  cloud: { position: "absolute", zIndex: 3 },
  sun: { position: "absolute", left: 0, top: 0, zIndex: 1 },
  sunChip: { position: "absolute", top: "100%", alignSelf: "center", marginTop: -6, backgroundColor: "rgba(43,10,22,0.72)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  sunChipText: { color: "#fff", fontSize: 12 },
  moon: { position: "absolute" },
  star: { position: "absolute", width: 4, height: 4, borderRadius: 2, backgroundColor: "#fff" },
  tip: { position: "absolute", zIndex: 7, left: "7%", right: "7%", bottom: "7%", backgroundColor: "#fff", borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  tipText: { color: "#4A0F25", fontSize: 14, textAlign: "center" },
  hint: { position: "absolute", left: 0, right: 0, bottom: -4, textAlign: "center", color: "rgba(255,255,255,0.6)", fontSize: 11, letterSpacing: 0.6 },
});
