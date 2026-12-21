import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text } from "react-native";
import { useApp, type Notice as NoticeData } from "../state/AppState";
import { FONT } from "../theme";

/**
 * Short "watermark" in the middle of the screen after an update or a locate ("Actualizado", "Reubicado").
 * It fades in, stays about a second and disappears; it never takes touches.
 */
export default function Notice() {
  const { notice } = useApp();
  const opacity = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState<NoticeData | null>(null);

  useEffect(() => {
    if (!notice) return;
    setShown(notice);
    opacity.setValue(0);
    const anim = Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.delay(1100),
      Animated.timing(opacity, { toValue: 0, duration: 450, useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [notice?.id, notice, opacity]);

  if (!shown) return null;
  return (
    <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" style={[s.wrap, { opacity }]}>
      <Text style={[s.text, { fontFamily: FONT.black }]}>{shown.text}</Text>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: {
    position: "absolute", left: 24, right: 24, top: "42%", alignItems: "center",
    backgroundColor: "rgba(42,18,32,0.82)", borderRadius: 22, paddingVertical: 16, paddingHorizontal: 22,
  },
  text: { color: "#fff", fontSize: 26, letterSpacing: 1, textAlign: "center" },
});
