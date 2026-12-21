import { useState } from "react";
import { Linking, Platform, TextInput, View } from "react-native";
import { ApiError, postJson } from "../src/api/client";
import { Body, Button, Card, Chip, Choice, H2, Screen, ScreenHeader, Wrap } from "../src/components/ui";
import { GATEWAY_SMS_NUMBER } from "../src/config";
import { buildSmsUrl } from "../src/domain/smsLink";
import { SMS_EXAMPLES, SMS_MAX_CHARS, simSender, type SimReply } from "../src/domain/smsSim";
import { useApp } from "../src/state/AppState";
import { usePalette } from "../src/theme";

export default function SmsFallback() {
  const { meta, deviceId } = useApp();
  const p = usePalette();
  const [error, setError] = useState("");
  const [text, setText] = useState("UV");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<SimReply | null>(null);
  const [simError, setSimError] = useState("");
  // Server-provided number wins (can change without an app release); env value is the default.
  const number = meta?.data.gateway_sms_number || GATEWAY_SMS_NUMBER;
  const url = buildSmsUrl(number, Platform.OS === "ios" ? "ios" : "android", "UV");

  async function open() {
    if (!url) return;
    try {
      await Linking.openURL(url);
    } catch {
      setError("No se pudo abrir la aplicación de mensajes de este teléfono.");
    }
  }

  async function simulate() {
    if (busy || !text.trim()) return;
    setBusy(true);
    setSimError("");
    try {
      setReply(await postJson<SimReply>("/api/messages/simulate", { phone: simSender(deviceId), text: text.trim() }));
    } catch (e) {
      setReply(null);
      setSimError(
        e instanceof ApiError && e.status === 429
          ? "Demasiados mensajes seguidos. Espere un minuto e intente de nuevo."
          : "No se pudo contactar al servidor. El simulador necesita internet; el SMS real no.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen noBar>
      <ScreenHeader label="SMS" title="Sin internet, con un mensaje" />
      <Card>
        <H2>Consulta por SMS</H2>
        <Body>
          Sin internet, envíe un mensaje con la palabra <Body style={{ fontWeight: "800" }}>UV</Body> y recibirá la lectura en pocos
          segundos. Si se equivoca al escribir (por ejemplo «UB»), el servidor lo corrige.
        </Body>
        <Body muted small>
          Comandos útiles: UV · HORA (mejores horas) · AYUDA. El mensaje usa el saldo normal de su plan; la respuesta tiene menos
          de 160 caracteres.
        </Body>
      </Card>
      {url ? (
        <>
          <Button label="Abrir mensajes con «UV»" onPress={open} />
          {error ? <Body small style={{ fontWeight: "700" }}>{error}</Body> : null}
        </>
      ) : (
        <Card>
          <Body style={{ fontWeight: "700" }}>El número real de SMS aún no está disponible.</Body>
          <Body muted small>
            Todavía no hay un número de pasarela configurado, así que ningún teléfono responde. Mientras tanto puede probar el
            mismo servicio con el simulador de abajo.
          </Body>
        </Card>
      )}

      <Card>
        <H2>Probar el SMS aquí (simulador)</H2>
        <Chip tone="warn" label="Simulación: no es un SMS real y necesita internet" />
        <Body muted small>Escriba un comando o toque uno. Responde el mismo servidor que atenderá los SMS reales.</Body>
        <Wrap>
          {SMS_EXAMPLES.map((c) => (
            <Choice key={c} label={c} selected={text.trim().toUpperCase() === c} onPress={() => setText(c)} />
          ))}
        </Wrap>
        <TextInput
          value={text}
          onChangeText={setText}
          maxLength={160}
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="Mensaje a enviar"
          onSubmitEditing={() => { void simulate(); }}
          style={{ borderWidth: 2, borderColor: p.line, borderRadius: 12, padding: 12, fontSize: 16, color: p.text, backgroundColor: p.card }}
        />
        <Button label={busy ? "Enviando…" : "Enviar"} disabled={busy || !text.trim()} onPress={() => { void simulate(); }} />
        <View accessibilityLiveRegion="polite" style={{ gap: 6 }}>
          {reply ? (
            <>
              <Body style={{ fontWeight: "700" }}>{reply.reply}</Body>
              <Body muted small>
                {reply.chars} de {SMS_MAX_CHARS} caracteres{reply.chars <= SMS_MAX_CHARS ? " · cabe en un SMS" : " · excede un SMS"}
              </Body>
            </>
          ) : null}
          {simError ? <Body small style={{ fontWeight: "700" }}>{simError}</Body> : null}
        </View>
      </Card>
    </Screen>
  );
}
