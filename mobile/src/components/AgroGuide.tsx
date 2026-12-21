import { Linking, View } from "react-native";
import { AGRO_SECTIONS, EVIDENCE_TAG, PLANTAE_URL, PRISMAB_URL } from "../domain/agroGuide";
import { Body, Button, Card, Chip, H2, Wrap } from "./ui";

/** Expanded agronomy content (RF-04): what each radiation measure means, what it is for, and how sure we are. */
export default function AgroGuide() {
  return (
    <>
      {AGRO_SECTIONS.map((sec) => (
        <Card key={sec.id}>
          <H2>{sec.title}</H2>
          {sec.intro ? <Body muted small>{sec.intro}</Body> : null}
          {sec.items.map((it, i) => (
            <View key={i} style={{ gap: 4 }}>
              <Body>{`• ${it.text}`}</Body>
              <Wrap><Chip tone={EVIDENCE_TAG[it.evidence].warn ? "warn" : "neutral"} label={EVIDENCE_TAG[it.evidence].label} /></Wrap>
            </View>
          ))}
        </Card>
      ))}
      <Card>
        <H2>Fuentes consultadas</H2>
        <Body muted small>
          Ambas son páginas comerciales de empresas de sensores y no citan literatura científica: sirven para entender los usos, no como
          prueba. Consultadas el 22 de octubre de 2026.
        </Body>
        <Button variant="ghost" label="Plantae: sensor de radiación solar" onPress={() => { void Linking.openURL(PLANTAE_URL); }} />
        <Button variant="ghost" label="PRISMAB: el piranómetro en la agricultura" onPress={() => { void Linking.openURL(PRISMAB_URL); }} />
      </Card>
    </>
  );
}
