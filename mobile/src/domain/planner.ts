/** Port of backend/app/domain/planner.py: group hourly UV into contiguous traffic-light windows. */
import { classify, type Light } from "./classification";

export interface HourPoint {
  /** Local ISO time, "YYYY-MM-DDTHH:00" */
  time: string;
  uvi: number;
}

export interface Window {
  start: string; // "HH:MM"
  end: string; // "HH:MM" (end of the last hour; "24:00" for 23:00)
  light: Light;
  peak_uvi: number;
}

const hhmm = (iso: string) => iso.slice(11, 16);
const endOf = (iso: string) => {
  const h = Number(iso.slice(11, 13)) + 1;
  return h < 24 ? `${String(h).padStart(2, "0")}:00` : "24:00";
};

export function buildWindows(hours: HourPoint[]): Window[] {
  const windows: Window[] = [];
  for (const h of hours) {
    if (h.uvi < 0.5) continue; // night / negligible UV
    const light = classify(h.uvi).light;
    const last = windows[windows.length - 1];
    if (last && last.light === light && last.end === hhmm(h.time)) {
      last.end = endOf(h.time);
      last.peak_uvi = Math.max(last.peak_uvi, h.uvi);
    } else {
      windows.push({ start: hhmm(h.time), end: endOf(h.time), light, peak_uvi: h.uvi });
    }
  }
  return windows;
}

export const greenWindows = (windows: Window[]) => windows.filter((w) => w.light === "green");
