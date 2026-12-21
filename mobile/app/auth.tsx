import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import BrandLogo from "../src/art/BrandLogo";
import { Body, Button, Card, H2 } from "../src/components/ui";
import { friendlyError, validateCredentials } from "../src/auth/session";
import { useAuth } from "../src/state/AuthState";
import { FONT, usePalette, WINE } from "../src/theme";

export default function AuthScreen() {
  const { signIn, signUp, skip } = useAuth();
  const router = useRouter();
  const p = usePalette();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const register = mode === "register";

  async function submit() {
    if (busy) return;
    const problem = validateCredentials(email, password, register ? name : undefined);
    if (problem) return setError(problem);
    setBusy(true);
    setError("");
    try {
      if (register) await signUp(email, password, name);
      else await signIn(email, password);
      router.replace("/");
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  const input = [s.input, { borderColor: p.line, backgroundColor: p.card, color: p.text, fontFamily: FONT.regular }];
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: WINE[900] }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.brand}>
          <BrandLogo width={300} />
        </View>
        <Card>
          <H2>{register ? "Crear cuenta" : "Iniciar sesión"}</H2>
          {register && (
            <TextInput accessibilityLabel="Nombre" placeholder="Nombre" placeholderTextColor={p.muted} style={input} value={name}
              onChangeText={setName} autoCapitalize="words" autoComplete="name" textContentType="name" maxLength={60} />
          )}
          <TextInput accessibilityLabel="Correo electrónico" placeholder="Correo electrónico" placeholderTextColor={p.muted} style={input}
            value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
            autoComplete="email" textContentType="emailAddress" maxLength={254} />
          <TextInput accessibilityLabel="Contraseña" placeholder="Contraseña (8 o más caracteres)" placeholderTextColor={p.muted} style={input}
            value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false}
            autoComplete={register ? "new-password" : "current-password"} textContentType={register ? "newPassword" : "password"}
            maxLength={128} onSubmitEditing={submit} />
          {error ? <Text accessibilityLiveRegion="polite" style={[s.error, { fontFamily: FONT.bold }]}>{error}</Text> : null}
          <Button label={busy ? "Un momento…" : register ? "Crear cuenta" : "Entrar"} onPress={submit} disabled={busy} />
          <Button variant="ghost" label={register ? "Ya tengo cuenta" : "No tengo cuenta: registrarme"}
            onPress={() => { setMode(register ? "login" : "register"); setError(""); }} />
        </Card>
        <Button variant="light" label="Continuar sin cuenta" onPress={() => { skip(); router.replace("/"); }} />
        <Body small style={{ color: WINE[100], textAlign: "center" }}>
          La cuenta es opcional: el semáforo, las horas y las alertas funcionan sin ella. Su contraseña no se guarda: el servidor conserva solo un código cifrado (hash).
        </Body>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: "center", padding: 20, gap: 14 },
  brand: { alignItems: "center", gap: 8, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, height: 50, fontSize: 16 },
  error: { color: "#B00020", fontSize: 14 },
});
