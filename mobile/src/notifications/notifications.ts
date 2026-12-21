import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { planNotifications, type NotifyPrefs } from "../domain/schedule";
import type { HourPoint } from "../domain/planner";

const CHANNEL_ID = "uv-alerts";

/** Call once at startup: foreground display behaviour + the Android channel (required on 8.0+). */
export async function setupNotifications(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Alertas de radiación UV",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

export async function ensurePermission(): Promise<boolean> {
  const existing = await Notifications.getPermissionsAsync();
  if (existing.status === "granted") return true;
  const asked = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: false },
  });
  return asked.status === "granted";
}

/**
 * Replace every scheduled local notification with the plan for the cached forecast.
 * Runs after each sync (foreground or background) and works fully offline.
 * Returns how many notifications were scheduled.
 */
export async function rescheduleNotifications(hours: HourPoint[], prefs: NotifyPrefs, nowMs = Date.now()): Promise<number> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!prefs.enabled) return 0;
  const perm = await Notifications.getPermissionsAsync();
  if (perm.status !== "granted") return 0;
  const plan = planNotifications(hours, nowMs, prefs);
  for (const p of plan) {
    await Notifications.scheduleNotificationAsync({
      content: { title: p.title, body: p.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(p.atMs), channelId: CHANNEL_ID },
    });
  }
  return plan.length;
}

/** Fires in a few seconds so a tester can confirm notifications reach the device. */
export async function sendTestNotification(): Promise<boolean> {
  if (!(await ensurePermission())) return false;
  await Notifications.scheduleNotificationAsync({
    content: { title: "UV Willak", body: "Prueba: las notificaciones funcionan en este dispositivo." },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL_ID },
  });
  return true;
}
