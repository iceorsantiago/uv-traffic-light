import { useEffect, useId, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import type { Light } from "../domain/classification";
import { useReduceMotion } from "./useReduceMotion";

const HALO: Record<Light, string> = { green: "#35D400", yellow: "#FFD21F", red: "#FF3B3B" };

/**
 * The hero's moving "logo": a sun whose rays spin and whose halo takes the colour of the current
 * traffic light, pulsing faster and wider as the UV index rises.
 */
export default function Sun({ uvi, light, size = 120 }: { uvi: number; light: Light; size?: number }) {
  const id = useId().replace(/:/g, "");
  const reduce = useReduceMotion();
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const intensity = Math.min(1.4, Math.max(0.15, uvi / 9));
  const pulseMs = Math.max(1400, 4200 - intensity * 2400);
  const len = 14 + 16 * Math.min(1, intensity);
  const rays = Array.from({ length: 16 }, (_, i) => i * 22.5);

  useEffect(() => {
    if (reduce) return;
    const a = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 48000, easing: Easing.linear, useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [reduce, spin]);

  useEffect(() => {
    if (reduce) return;
    const a = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: pulseMs / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: pulseMs / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    a.start();
    return () => a.stop();
  }, [reduce, pulse, pulseMs]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  const haloScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.1] });
  const haloOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] });

  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: haloScale }], opacity: haloOpacity }]}>
        <Svg width={size} height={size} viewBox="-100 -100 200 200">
          <Defs>
            <RadialGradient id={`${id}-halo`}>
              <Stop offset="0.55" stopColor={HALO[light]} stopOpacity="0.55" />
              <Stop offset="1" stopColor={HALO[light]} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle r="98" fill={`url(#${id}-halo)`} />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
        <Svg width={size} height={size} viewBox="-100 -100 200 200">
          {rays.map((a, i) => (
            <Rect key={a} x="-3.5" y={-62 - len} width="7" height={len} rx="3.5" fill="#FFC93C" opacity={i % 2 ? 0.7 : 1} transform={`rotate(${a})`} />
          ))}
        </Svg>
      </Animated.View>
      <Svg width={size} height={size} viewBox="-100 -100 200 200" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={`${id}-core`} cx="38%" cy="32%" r="80%">
            <Stop offset="0" stopColor="#FFF4C2" />
            <Stop offset="0.5" stopColor="#FFC93C" />
            <Stop offset="1" stopColor="#F28C1B" />
          </RadialGradient>
        </Defs>
        <Circle r="52" fill={`url(#${id}-core)`} />
        <Circle r="52" fill="none" stroke={HALO[light]} strokeWidth="3" strokeOpacity="0.7" />
      </Svg>
    </View>
  );
}
