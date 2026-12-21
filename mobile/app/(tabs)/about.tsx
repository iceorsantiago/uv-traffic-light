import { View } from "react-native";
import BrandLogo from "../../src/art/BrandLogo";
import { Body, Button, Card, Chip, H2, Screen, ScreenHeader, Wrap } from "../../src/components/ui";
import { APP_VERSION, API_BASE } from "../../src/config";
import { useApp } from "../../src/state/AppState";

export default function AboutScreen() {
  const { current, forecast, deviceId, meta, refresh, refreshing, online } = useApp();
  const c = current?.data;
  const validated = c?.validated === true;

  return (
    <Screen>
      <ScreenHeader label="DATOS" title="Transparencia ante todo" lead="Qué sabemos, qué no, y cómo cuidamos su información." />

      <Card>
        <H2>Sobre UV Willak</H2>
        <View style={{ alignItems: "center" }}><BrandLogo width={300} /></View>
        <Body>
          UV Willak traduce el índice UV de Yachay Tech y Urcuquí en un semáforo con consejos de salud y de agricultura.
        </Body>
        <Body muted small>
          Pendiente: un hablante nativo de Kichwa debe confirmar el nombre «Willak» (significado y ortografía) antes de usarlo en material oficial.
        </Body>
        <Body muted small>Ilustración del campus: Compufest, Yachay Tech (uso por confirmar con la organización). Sol, cielo y semáforo: equipo, con ayuda de IA.</Body>
      </Card>

      <Card>
        <H2>De dónde sale el número</H2>
        <Body>
          El índice UV viene del modelo numérico de Open-Meteo para el punto de referencia de Yachay Tech / Urcuquí
          {c?.elevation_m ? ` (altitud ${c.elevation_m} m)` : ""}. No es una medición hecha en el campus.
        </Body>
        <Wrap>
          <Chip tone={validated ? "neutral" : "warn"} label={validated ? "Validado con medidor local" : "Sin validar con medidor local"} />
          {c?.correction === "clear_sky" && <Chip label="Ajustado con cielo despejado físico" />}
          {c?.stale && <Chip tone="warn" label="Dato no actual" />}
        </Wrap>
        {c?.correction === "clear_sky" && c.uvi_model != null && (
          <Body muted small>Valor del modelo sin ajuste: {c.uvi_model}. El ajuste evita subestimar los picos y nunca baja el valor del modelo.</Body>
        )}
        <Body muted small>
          Los picos reales pueden ser mayores que los del modelo. Hasta comparar con un medidor UV portátil, trate el número
          como una estimación.
        </Body>
      </Card>

      <Card>
        <H2>Sin conexión</H2>
        <Body>
          Si no hay internet, la app calcula el UV de ahora con el último pronóstico guardado y lo marca como «estimado». Si no hay
          nada confiable, no muestra ningún número y le propone consultar por SMS.
        </Body>
      </Card>

      <Card>
        <H2>Avisos importantes</H2>
        <Body small>• El tiempo hasta quemadura y las recomendaciones agrícolas son estimaciones educativas, no consejo médico ni agronómico.</Body>
        <Body small>• Las reglas agrícolas son heurísticas pendientes de validación por un agrónomo.</Body>
        <Body small>• Privacidad: la app no pide número de teléfono ni envía datos personales. El GPS es opcional (se activa en «Mapa y ubicación»): solo se envían coordenadas redondeadas a una celda de unos 11 km, no se guardan en el servidor y no hay seguimiento en segundo plano. Su perfil se guarda solo en este teléfono.</Body>
        <Body small>• Kichwa: próximamente. No se muestra ninguna traducción hasta que un hablante nativo la revise.</Body>
      </Card>

      <Card>
        <H2>Actualizar datos</H2>
        <Body muted small>También puede tocar el ícono de actualizar (arriba a la derecha) en cualquier pantalla.</Body>
        <Button label={refreshing ? "Actualizando…" : "Actualizar ahora"} disabled={refreshing} onPress={() => { void refresh(true, "update"); }} />
        {online !== null && !refreshing ? (
          <View accessibilityLiveRegion="polite">
            <Body small style={{ fontWeight: "700" }}>
              {online ? "Datos actualizados." : "No se pudo contactar al servidor; se muestran los últimos datos guardados."}
            </Body>
          </View>
        ) : null}
      </Card>

      <Card>
        <H2>Diagnóstico</H2>
        <Body muted small>Versión {APP_VERSION}</Body>
        <Body muted small>Servidor: {API_BASE}</Body>
        <Body muted small>ID anónimo de instalación: {deviceId ? `${deviceId.slice(0, 8)}…` : "—"} (no se envía al servidor)</Body>
        <Body muted small>Pronóstico guardado: {forecast ? new Date(forecast.fetchedAt).toLocaleString("es-EC") : "ninguno"}</Body>
        <Body muted small>Fuente: {meta ? "servidor" : "sin datos del servidor"}</Body>
      </Card>
    </Screen>
  );
}
