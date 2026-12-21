import { useEffect, useRef } from "react";
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { classify, LIGHT_ES } from "../domain/classification";
import { useApp } from "../state/AppState";
import { useAuth } from "../state/AuthState";
import { FONT, LAMP_ON, WINE } from "../theme";
import { ResetIcon, UserIcon } from "./Icons";

// The UV Willak icon (docs/brand): sunrise over the Yachay campus mountains.
const ICON = require("../../assets/brand/uv-willak-icon-160.png");

/**
 * Wine top bar shown on every tab. Two controls sit in the corners:
 *   left  = account (opens the login screen, or Profile when already signed in)
 *   right = update (asks the server for fresh readings; spins while loading)
 * The UV Willak brand and the live UV chip sit between them. There is no pull-to-refresh.
 */
export default function AppBar() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { now, refresh, refreshing } = useApp();
  const level = now.kind === "unavailable" ? null : classify(now.uvi);
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!refreshing) { spin.setValue(0); return; }
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [refreshing, spin]);

  return (
    <View style={[s.bar, { paddingTop: insets.top + 8 }]}>
      <Pressable
        style={s.corner}
        onPress={() => router.push(user ? "/profile" : "/auth")}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={user ? `Cuenta de ${user.display_name}: abrir perfil` : "Iniciar sesión"}
      >
        <UserIcon color="#fff" size={22} />
      </Pressable>

      <View style={s.center} accessible accessibilityRole="header" accessibilityLabel={`UV Willak${level && now.kind !== "unavailable" ? `. UV ahora ${now.uvi.toFixed(1)}, ${LIGHT_ES[level.light]}` : ""}`}>
        <Image source={ICON} style={s.icon} accessibilityIgnoresInvertColors />
        <Text style={[s.name, { fontFamily: FONT.black }]} numberOfLines={1}>
          UV <Text style={{ fontFamily: FONT.regular, opacity: 0.85 }}>WILLAK</Text>
        </Text>
        {level && now.kind !== "unavailable" && (
          <View style={s.chip}>
            <View style={[s.dot, { backgroundColor: LAMP_ON[level.light] }]} />
            <Text style={[s.chipText, { fontFamily: FONT.bold }]}>{now.uvi.toFixed(1)}</Text>
          </View>
        )}
      </View>

      <Pressable
        style={s.corner}
        onPress={() => { void refresh(true, "update"); }}
        disabled={refreshing}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Actualizar datos"
        accessibilityState={{ busy: refreshing, disabled: refreshing }}
      >
        <Animated.View style={{ transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-360deg"] }) }] }}>
          <ResetIcon color="#fff" size={22} />
        </Animated.View>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  bar: { backgroundColor: WINE[900], paddingHorizontal: 10, paddingBottom: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  corner: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.12)" },
  center: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 6 },
  icon: { width: 34, height: 34, borderRadius: 9 },
  name: { color: "#fff", fontSize: 18, letterSpacing: -0.3, flexShrink: 1 },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "rgba(255,255,255,0.14)", borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { color: "#fff", fontSize: 12 },
});
