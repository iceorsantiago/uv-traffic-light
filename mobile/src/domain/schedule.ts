/**
 * Pure planner for local notifications (MOBILE_APP_PLAN.md, Appendix B). No Expo imports, so it
 * is unit-tested without a device. Works offline: it only needs the cached hourly forecast.
 */
import { classify, LIGHT_ES, LIGHT_RANK, type Light } from "./classification";
import { buildWindows, greenWindows, type HourPoint } from "./planner";
import { ecuadorLocalIso, ecuadorLocalToMs } from "./time";

export interface NotifyPrefs {
  enabled: boolean;
  /** Notify from this level upward (rise to yellow or to red). */
  threshold: "yellow" | "red";
  morningSummary: boolean;
  /** "HH:MM" Ecuador local time */
  wakeTime: string;
}

export const DEFAULT_PREFS: NotifyPrefs = { enabled: false, threshold: "red", morningSummary: true, wakeTime: "06:30" };

export const LEAD_MIN = 10;
export const MAX_PER_DAY = 6;

export interface PlannedNotification {
  atMs: number;
  title: string;
  body: string;
  kind: "rise" | "summary";
}

export function planNotifications(hours: HourPoint[], nowMs: number, prefs: NotifyPrefs): PlannedNotification[] {
  if (!prefs.enabled || hours.length === 0) return [];
  const out: PlannedNotification[] = [];
  const minRank = LIGHT_RANK[prefs.threshold];
  const light = (h: HourPoint): Light => classify(h.uvi).light;

  for (let i = 0; i + 1 < hours.length; i++) {
    const a = light(hours[i]);
    const b = light(hours[i + 1]);
    if (LIGHT_RANK[b] > LIGHT_RANK[a] && LIGHT_RANK[b] >= minRank) {
      const atMs = ecuadorLocalToMs(hours[i + 1].time) - LEAD_MIN * 60_000;
      if (atMs > nowMs) {
        out.push({
          atMs,
          kind: "rise",
          title: `UV sube a ${LIGHT_ES[b]}`,
          body: `A las ${hours[i + 1].time.slice(11, 16)} el índice UV pasa a ${LIGHT_ES[b]}. Protéjase.`,
        });
      }
    }
  }

  if (prefs.morningSummary) {
    const windows = buildWindows(hours);
    const hasRed = windows.some((w) => w.light === "red");
    const day = ecuadorLocalIso(nowMs).slice(0, 10);
    const wakeMs = ecuadorLocalToMs(`${day}T${prefs.wakeTime}`);
    if (hasRed && wakeMs > nowMs) {
      const best = greenWindows(windows).filter((w) => w.start >= prefs.wakeTime);
      out.push({
        atMs: wakeMs,
        kind: "summary",
        title: "UV Willak: el semáforo de hoy",
        body: best.length
          ? `Mejores horas para el sol: ${best.map((w) => `${w.start}–${w.end}`).join(", ")}.`
          : "Hoy llega a ROJO. Use protección durante el día.",
      });
    }
  }

  return out.sort((x, y) => x.atMs - y.atMs).slice(0, MAX_PER_DAY);
}
