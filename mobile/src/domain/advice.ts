/**
 * Port of backend/app/domain/advice.py. The knowledge base is a bundled copy of
 * backend/app/data/knowledge.json (npm run sync:knowledge); a test fails if it drifts.
 */
import kb from "../../assets/knowledge.json";
import { classify, type UVLevel } from "./classification";

export const HEALTH_ES: Record<UVLevel["key"], string> = {
  low: "Sin protección necesaria para la mayoría. Use lentes si hay mucho brillo.",
  moderate: "Busque sombra al mediodía. Use sombrero, lentes y protector FPS 30+.",
  high: "Reduzca el sol al mediodía. Sombrero, lentes, camisa y protector FPS 30+ cada 2 h.",
  very_high: "Evite el sol de 10:00 a 16:00. Protección total: sombrero, lentes, manga larga, FPS 50+.",
  extreme: "Evite estar al aire libre de 10:00 a 16:00. Protección máxima y busque sombra siempre.",
};

export const STAGE_KEYS = ["seedling", "vegetative", "flowering", "harvest"] as const;
export type StageKey = (typeof STAGE_KEYS)[number];

export interface AgroAdvice {
  crop: string;
  stage: string;
  advice: string;
  crop_note: string | null;
  evidence: string;
  review_status: string;
  references: string[];
}

type KB = {
  review: { status: string };
  references: Record<string, string>;
  stages: Record<string, { es: string }>;
  stage_advice: Record<string, Record<string, unknown>>;
  crops: Record<string, { es: string; note: string }>;
};
const knowledge = kb as unknown as KB;

export const healthAdvice = (uvi: number) => HEALTH_ES[classify(uvi).key];
/** First sentence of the advice: the one-line action on the phone home screen. */
export const actionLine = (uvi: number) => healthAdvice(uvi).split(". ")[0].replace(/\.$/, "") + ".";

export const cropOptions = (): { key: string; label: string }[] =>
  Object.entries(knowledge.crops).map(([key, v]) => ({ key, label: v.es }));

export const stageOptions = (): { key: StageKey; label: string }[] =>
  STAGE_KEYS.map((key) => ({ key, label: knowledge.stages[key].es }));

export function agroAdvice(uvi: number, crop: string, stage: string): AgroAdvice {
  const c = knowledge.crops[crop];
  const rule = knowledge.stage_advice[stage];
  if (!c) throw new RangeError(`unknown crop: ${crop}`);
  if (!rule) throw new RangeError(`unknown stage: ${stage}`);
  const light = classify(uvi).light;
  return {
    crop: c.es,
    stage: knowledge.stages[stage].es,
    advice: rule[light] as string,
    crop_note: light !== "green" ? c.note : null,
    evidence: rule.evidence as string,
    review_status: knowledge.review.status,
    references: (rule.refs as string[]).map((r) => knowledge.references[r]),
  };
}
