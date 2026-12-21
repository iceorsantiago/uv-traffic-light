import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppBar from "./AppBar";
import { FONT, usePalette, WINE } from "../theme";

/** `noBar` hides the brand bar for screens that already show a native header (e.g. the SMS modal). */
export function Screen({ children, flush, noBar }: { children: ReactNode; flush?: boolean; noBar?: boolean }) {
  const p = usePalette();
  // Edge-to-edge Android: modal screens have no tab bar above the gesture bar, so pad the end of the scroll by its inset.
  const insets = useSafeAreaInsets();
  const base = flush ? s.flush : s.scroll;
  return (
    <View style={{ flex: 1, backgroundColor: p.bg }}>
      {noBar ? null : <AppBar />}
      <ScrollView contentContainerStyle={noBar ? [base, { paddingBottom: 36 + insets.bottom }] : base} keyboardShouldPersistTaps="handled" overScrollMode="never" bounces={false}>
        {children}
      </ScrollView>
    </View>
  );
}

/** "— LABEL —" over a big title, as in the Compufest section headings. */
export function ScreenHeader({ label, title, lead }: { label: string; title: string; lead?: string }) {
  const p = usePalette();
  return (
    <View style={s.head}>
      <View style={s.labelRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[s.rule, { backgroundColor: p.brand, opacity: 0.4 }]} />
        <Text style={[s.label, { color: p.brand, fontFamily: FONT.black }]}>{label}</Text>
        <View style={[s.rule, { backgroundColor: p.brand, opacity: 0.4 }]} />
      </View>
      <Text accessibilityRole="header" style={[s.title, { color: "#2A1220", fontFamily: FONT.black }]}>{title}</Text>
      {lead ? <Text style={[s.lead, { color: p.muted, fontFamily: FONT.regular }]}>{lead}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const p = usePalette();
  return <View style={[s.card, { backgroundColor: p.card, borderColor: p.line }, style]}>{children}</View>;
}

export function H1({ children }: { children: ReactNode }) {
  const p = usePalette();
  return <Text accessibilityRole="header" style={[s.h1, { color: p.text, fontFamily: FONT.black }]}>{children}</Text>;
}

export function H2({ children }: { children: ReactNode }) {
  return <Text accessibilityRole="header" style={[s.h2, { fontFamily: FONT.black }]}>{children}</Text>;
}

export function Body({ children, muted, small, style }: { children: ReactNode; muted?: boolean; small?: boolean; style?: StyleProp<TextStyle> }) {
  const p = usePalette();
  return (
    <Text style={[{ color: muted ? p.muted : p.text, fontSize: small ? 13 : 16, lineHeight: small ? 18 : 23, fontFamily: FONT.regular }, style]}>
      {children}
    </Text>
  );
}

/** Status chip. `tone="warn"` is used for anything the user should not overlook (stale, estimate, unvalidated). */
export function Chip({ label, tone = "neutral" }: { label: string; tone?: "neutral" | "warn" }) {
  const p = usePalette();
  const bg = tone === "warn" ? p.warnBg : p.soft;
  const fg = tone === "warn" ? p.warnText : p.muted;
  return (
    <View style={[s.chip, { backgroundColor: bg, borderColor: tone === "warn" ? "#F5B335" : p.line }]}>
      <Text style={{ color: fg, fontSize: 12, fontFamily: FONT.bold }}>{label}</Text>
    </View>
  );
}

export function Button({ label, onPress, variant = "primary", disabled }: { label: string; onPress: () => void; variant?: "primary" | "ghost" | "light"; disabled?: boolean }) {
  const p = usePalette();
  const bg = variant === "primary" ? p.brand : variant === "light" ? "#FFFFFF" : "transparent";
  const fg = variant === "primary" ? p.onBrand : p.brand;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: bg, borderColor: variant === "ghost" ? p.brand : bg, opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
      ]}
    >
      <Text style={{ color: fg, fontSize: 16, fontFamily: FONT.bold }}>{label}</Text>
    </Pressable>
  );
}

/** Selectable pill (single choice). Selected state is conveyed by a check mark and not by colour alone. */
export function Choice({ label, selected, onPress, disabled, hint }: { label: string; selected: boolean; onPress: () => void; disabled?: boolean; hint?: string }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: !!disabled }}
      accessibilityLabel={hint ? `${label}, ${hint}` : undefined}
      disabled={disabled}
      onPress={onPress}
      style={[s.choice, { borderColor: selected ? p.brand : p.line, backgroundColor: selected ? WINE[100] : p.card }, disabled && { opacity: 0.6, borderStyle: "dashed" }]}
    >
      <Text style={{ color: selected ? WINE[900] : p.text, fontSize: 15, fontFamily: selected ? FONT.bold : FONT.regular }}>
        {selected ? "✓ " : ""}{label}{hint ? `  · ${hint}` : ""}
      </Text>
    </Pressable>
  );
}

export const Wrap = ({ children }: { children: ReactNode }) => <View style={s.wrap}>{children}</View>;

const s = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 36, gap: 14 },
  flush: { paddingBottom: 36 },
  head: { alignItems: "center", paddingTop: 10, paddingBottom: 6, gap: 8 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  rule: { width: 36, height: 1 },
  label: { fontSize: 13, letterSpacing: 4 },
  title: { fontSize: 30, textAlign: "center", letterSpacing: -0.6, lineHeight: 34 },
  lead: { fontSize: 15, lineHeight: 22, textAlign: "center", maxWidth: 420 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 20, padding: 16, gap: 8, shadowColor: "#4A0F25", shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 2 },
  h1: { fontSize: 26 },
  h2: { fontSize: 18, color: "#2A1220" },
  chip: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5, borderWidth: StyleSheet.hairlineWidth },
  button: { borderWidth: 2, borderRadius: 12, paddingVertical: 13, paddingHorizontal: 18, alignItems: "center", minHeight: 48, justifyContent: "center" },
  choice: { borderWidth: 2, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 13, minHeight: 44, justifyContent: "center" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
