import { useRouter } from "expo-router";
import AgroGuide from "../../src/components/AgroGuide";
import { Body, Button, Card, Chip, Choice, H2, Screen, ScreenHeader, Wrap } from "../../src/components/ui";
import { agroAdvice, cropOptions, stageOptions } from "../../src/domain/advice";
import { LIGHT_ES, classify } from "../../src/domain/classification";
import { useApp } from "../../src/state/AppState";

const EVIDENCE_LABEL: Record<string, string> = {
  heuristic: "Heurística (no validada en campo)",
};

export default function FieldScreen() {
  const { profile, updateProfile, now } = useApp();
  const router = useRouter();
  const ready = profile.crop && profile.stage && now.kind !== "unavailable";
  const advice = ready ? agroAdvice(now.uvi, profile.crop!, profile.stage!) : null;

  return (
    <Screen>
      <ScreenHeader label="MI CAMPO" title="Tu cultivo y el sol" lead="Elija cultivo y etapa para ver qué hacer hoy." />
      <Card>
        <H2>Cultivo</H2>
        <Wrap>
          {cropOptions().map((c) => (
            <Choice key={c.key} label={c.label} selected={profile.crop === c.key} onPress={() => updateProfile({ crop: c.key })} />
          ))}
        </Wrap>
        <H2>Etapa</H2>
        <Wrap>
          {stageOptions().map((s) => (
            <Choice key={s.key} label={s.label} selected={profile.stage === s.key} onPress={() => updateProfile({ stage: s.key })} />
          ))}
        </Wrap>
      </Card>

      {!profile.crop || !profile.stage ? (
        <Card><Body muted>Elija un cultivo y una etapa para ver la recomendación.</Body></Card>
      ) : now.kind === "unavailable" ? (
        <Card>
          <Body>Necesitamos una lectura de UV para recomendar. Conéctese a internet o consulte por SMS.</Body>
          <Button label="Consultar por SMS" onPress={() => router.push("/sms")} />
        </Card>
      ) : advice ? (
        <Card>
          <H2>{advice.crop} · {advice.stage}</H2>
          <Body muted small>UV {now.uvi.toFixed(1)} · semáforo {LIGHT_ES[classify(now.uvi).light]}</Body>
          <Body style={{ fontSize: 18, fontWeight: "700" }}>{advice.advice}</Body>
          {advice.crop_note ? <Body>{advice.crop_note}</Body> : null}
          <Wrap>
            <Chip tone="warn" label={EVIDENCE_LABEL[advice.evidence] ?? advice.evidence} />
            <Chip tone="warn" label={`Revisión: ${advice.review_status}`} />
          </Wrap>
          <Body muted small>
            Regla orientativa basada en literatura general sobre UV-B en plantas. No es una prescripción agronómica: valídela con
            un agrónomo antes de decidir.
          </Body>
          <Body muted small>Referencias: {advice.references.join(" | ")}</Body>
        </Card>
      ) : null}

      <AgroGuide />
    </Screen>
  );
}
