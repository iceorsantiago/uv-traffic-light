import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ClockIcon, InfoIcon, SproutIcon, SunIcon, UserIcon } from "../../src/components/Icons";
import { FONT, usePalette, WINE } from "../../src/theme";

export default function TabsLayout() {
  const p = usePalette();
  // Edge-to-edge Android: the system gesture/navigation bar is drawn over the app, so the bar must grow by that inset (A-27).
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: WINE[700],
        tabBarInactiveTintColor: p.muted,
        tabBarStyle: { backgroundColor: "#FFFFFF", borderTopColor: p.line, height: 64 + insets.bottom, paddingTop: 6, paddingBottom: 8 + insets.bottom },
        tabBarLabelStyle: { fontSize: 11, fontFamily: FONT.bold },
        tabBarActiveBackgroundColor: "transparent",
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Ahora", tabBarIcon: ({ color }) => <SunIcon color={color} size={22} /> }} />
      <Tabs.Screen name="hours" options={{ title: "Horas", tabBarIcon: ({ color }) => <ClockIcon color={color} size={22} /> }} />
      <Tabs.Screen name="field" options={{ title: "Mi campo", tabBarIcon: ({ color }) => <SproutIcon color={color} size={22} /> }} />
      <Tabs.Screen name="profile" options={{ title: "Perfil", tabBarIcon: ({ color }) => <UserIcon color={color} size={22} /> }} />
      <Tabs.Screen name="about" options={{ title: "Acerca de", tabBarIcon: ({ color }) => <InfoIcon color={color} size={22} /> }} />
    </Tabs>
  );
}
