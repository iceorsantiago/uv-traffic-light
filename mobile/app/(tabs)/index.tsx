import { View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import BurnList from "../../src/components/BurnList";
import Explorer from "../../src/components/Explorer";
import Hero from "../../src/components/Hero";
import LocationMap from "../../src/components/LocationMap";
import SemaphoreHero from "../../src/components/SemaphoreHero";
import { Body, Button, Card, Chip, H2, Screen, Wrap } from "../../src/components/ui";
import { healthAdvice } from "../../src/domain/advice";
import { useApp } from "../../src/state/AppState";
import { WINE } from "../../src/theme";

// Heights used by app/(tabs)/_layout.tsx (tab bar) and AppBar (8 top padding + 44 logo row + 10 bottom padding).
const APP_BAR_BODY = 62;
const TAB_BAR = 64;

export default function NowScreen() {
  const app = useApp();
  const router = useRouter();
  const { now, current, profile } = app;
  const validated = current?.data.validated === true;
  // First screen = whole display: window height minus the top bar (inset + padding + logo row) and the tab bar.
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const heroMin = Math.max(0, height - (insets.top + APP_BAR_BODY) - (TAB_BAR + insets.bottom));

  return (
    <Screen flush>
      <Hero minHeight={heroMin} />

      <View style={{ padding: 16, gap: 14 }}>
        {now.kind === "unavailable" ? (
          <Card>
            <H2>{app.hydrated ? "Sin datos de UV guardados" : "Cargando…"}</H2>
            {app.hydrated && (
              <>
                <Body>
                  No hay una lectura reciente ni un pronóstico guardado para este momento, así que no mostramos un número que
                  podría ser incorrecto.
                </Body>
                <Body muted small>Conéctese a internet y toque el ícono de actualizar (arriba a la derecha), o consulte por SMS.</Body>
                <Button label="Consultar por SMS" onPress={() => router.push("/sms")} />
              </>
            )}
          </Card>
        ) : (
          <>
            {!validated && (
              <Wrap>
                <Chip tone="warn" label="Sin validar con medidor local" />
              </Wrap>
            )}

            <SemaphoreHero uvi={now.uvi} />

            <Card>
              <H2>¿Qué hago ahora?</H2>
              <Body>{healthAdvice(now.uvi)}</Body>
            </Card>

            <Card>
              <H2>Tiempo hasta quemadura</H2>
              <Body muted small>Piel sin protección. Toque su tipo de piel para guardarlo.</Body>
              <BurnList uvi={now.uvi} skin={profile.skinType} onPick={(n) => app.updateProfile({ skinType: n })} />
              <Body muted small>Estimación educativa (escala Fitzpatrick y fórmula OMS), no consejo médico.</Body>
            </Card>
          </>
        )}

        <LocationMap />

        <Explorer liveUvi={now.kind === "unavailable" ? null : now.uvi} skin={profile.skinType} />

        {/* Always visible: the SMS screen itself says honestly when no gateway number is configured yet (SMS-01). */}
        <Button variant="ghost" label="¿Sin señal? Consultar por SMS" onPress={() => router.push("/sms")} />

        {app.online === false && now.kind !== "unavailable" && (
          <Body muted small>No se pudo contactar al servidor. Toque el ícono de actualizar (arriba a la derecha) para reintentar.</Body>
        )}
      </View>
    </Screen>
  );
}
