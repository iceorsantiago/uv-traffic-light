import { useState } from "react";
import { Alert, Switch, View } from "react-native";
import { useRouter } from "expo-router";
import { Body, Button, Card, Choice, H2, Screen, ScreenHeader, Wrap } from "../../src/components/ui";
import { SKIN_TYPES_ES } from "../../src/domain/exposure";
import { sendTestNotification } from "../../src/notifications/notifications";
import { useApp } from "../../src/state/AppState";
import { useAuth } from "../../src/state/AuthState";
import { WINE } from "../../src/theme";

const WAKE_TIMES = ["05:30", "06:30", "07:30"];

export default function ProfileScreen() {
  const { profile, updateProfile, prefs, updatePrefs, meta, scheduledCount } = useApp();
  const [msg, setMsg] = useState("");
  const { user, signOut, removeAccount } = useAuth();
  const router = useRouter();

  async function toggleNotifications(on: boolean) {
    const ok = await updatePrefs({ enabled: on });
    setMsg(on && !ok ? "No se activaron las alertas: falta el permiso de notificaciones (puede darlo en los ajustes del teléfono)." : "");
  }

  async function test() {
    const ok = await sendTestNotification();
    setMsg(ok ? "Enviada: debería aparecer en unos 5 segundos." : "Falta el permiso de notificaciones.");
  }

  return (
    <Screen>
      <ScreenHeader label="PERFIL" title="Personalice su semáforo" lead="Todo se guarda solo en este teléfono." />

      <Card>
        <H2>Cuenta</H2>
        {user ? (
          <>
            <Body>{`${user.display_name} · ${user.email}`}</Body>
            <Button variant="ghost" label="Cerrar sesión" onPress={() => { signOut(); }} />
            <Button variant="ghost" label="Eliminar mi cuenta" onPress={() =>
              Alert.alert("Eliminar cuenta", "Se borrará su cuenta del servidor. Esta acción no se puede deshacer.", [
                { text: "Cancelar", style: "cancel" },
                { text: "Eliminar", style: "destructive", onPress: () => { removeAccount().catch(() => setMsg("No se pudo eliminar la cuenta. Revise su conexión.")); } },
              ])} />
          </>
        ) : (
          <>
            <Body muted small>Opcional. Con una cuenta puede iniciar sesión en otro teléfono.</Body>
            <Button label="Iniciar sesión o registrarme" onPress={() => router.push("/auth")} />
          </>
        )}
      </Card>

      <Card>
        <H2>Tipo de piel</H2>
        <Body muted small>Se usa solo en este teléfono para calcular el tiempo hasta quemadura.</Body>
        {Object.entries(SKIN_TYPES_ES).map(([k, label]) => (
          <Choice key={k} label={`${k} · ${label}`} selected={profile.skinType === Number(k)} onPress={() => updateProfile({ skinType: Number(k) })} />
        ))}
        {profile.skinType ? <Button variant="ghost" label="Quitar" onPress={() => updateProfile({ skinType: null })} /> : null}
      </Card>

      <Card>
        <H2>Idioma</H2>
        <Wrap>
          <Choice label="Español" selected={profile.lang === "es"} onPress={() => updateProfile({ lang: "es" })} />
          {/* L-01: the UI is ready for Kichwa; nothing is translated until a native speaker reviews it. */}
          <Choice label="Kichwa" hint="Próximamente" selected={false} disabled onPress={() => {}} />
        </Wrap>
        <Body muted small>Kichwa estará disponible cuando un hablante nativo revise las traducciones.</Body>
      </Card>

      <Card>
        <H2>Avisos en este teléfono</H2>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <Body style={{ flex: 1 }}>Avisarme cuando el UV vaya a subir</Body>
          <Switch trackColor={{ false: "#D9C6CE", true: WINE[500] }} thumbColor="#FFFFFF" accessibilityLabel="Activar avisos de UV" value={prefs.enabled} onValueChange={(v) => { void toggleNotifications(v); }} />
        </View>
        {prefs.enabled && (
          <>
            <Body muted small>Avisar desde:</Body>
            <Wrap>
              <Choice label="Amarillo" selected={prefs.threshold === "yellow"} onPress={() => updatePrefs({ threshold: "yellow" })} />
              <Choice label="Rojo" selected={prefs.threshold === "red"} onPress={() => updatePrefs({ threshold: "red" })} />
            </Wrap>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <Body style={{ flex: 1 }}>Resumen de la mañana con las mejores horas</Body>
              <Switch trackColor={{ false: "#D9C6CE", true: WINE[500] }} thumbColor="#FFFFFF" accessibilityLabel="Resumen de la mañana" value={prefs.morningSummary} onValueChange={(v) => { void updatePrefs({ morningSummary: v }); }} />
            </View>
            {prefs.morningSummary && (
              <Wrap>
                {WAKE_TIMES.map((t) => (
                  <Choice key={t} label={t} selected={prefs.wakeTime === t} onPress={() => updatePrefs({ wakeTime: t })} />
                ))}
              </Wrap>
            )}
            <Body muted small>
              {scheduledCount} aviso(s) programado(s) para hoy. Funcionan sin internet: se calculan con el último pronóstico guardado.
              En algunos teléfonos el ahorro de batería puede retrasarlos.
            </Body>
            <Button variant="ghost" label="Enviar notificación de prueba" onPress={test} />
          </>
        )}
        {msg ? (
          <View accessibilityLiveRegion="polite">
            <Body small style={{ fontWeight: "700" }}>{msg}</Body>
          </View>
        ) : null}
      </Card>
    </Screen>
  );
}
