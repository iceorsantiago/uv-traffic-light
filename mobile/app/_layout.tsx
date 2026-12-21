import { useEffect } from "react";
import { View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Anton_400Regular } from "@expo-google-fonts/anton";
import { Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_900Black } from "@expo-google-fonts/inter";
import { useFonts } from "expo-font";
import "../src/background/task"; // defineTask must run at module scope
import { registerBackgroundSync } from "../src/background/task";
import { setupNotifications } from "../src/notifications/notifications";
import Notice from "../src/components/Notice";
import { AppProvider } from "../src/state/AppState";
import { AuthProvider, useAuth } from "../src/state/AuthState";
import { FONT, WINE } from "../src/theme";

function Routes() {
  const { ready, user, skipped } = useAuth();
  if (!ready) return <View style={{ flex: 1, backgroundColor: WINE[900] }} />;
  const inApp = !!user || skipped;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={inApp}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="sms"
          options={{ presentation: "modal", headerShown: true, title: "Sin señal: consulta por SMS", headerTintColor: "#fff", headerStyle: { backgroundColor: WINE[900] }, headerTitleStyle: { fontFamily: FONT.bold } }}
        />
        <Stack.Screen
          name="map"
          options={{ presentation: "modal", headerShown: true, title: "Mapa en vivo", headerTintColor: "#fff", headerStyle: { backgroundColor: WINE[900] }, headerTitleStyle: { fontFamily: FONT.bold } }}
        />
      </Stack.Protected>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="auth" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  // Fonts are bundled in the app, so this never needs the network.
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_900Black, Anton_400Regular });

  useEffect(() => {
    setupNotifications().catch(() => {});
    registerBackgroundSync();
  }, []);

  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: WINE[900] }} />;

  return (
    <AuthProvider>
      <AppProvider>
        <StatusBar style="light" />
        <View style={{ flex: 1 }}>
          <Routes />
          <Notice />
        </View>
      </AppProvider>
    </AuthProvider>
  );
}
