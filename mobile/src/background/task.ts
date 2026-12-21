/**
 * Background refresh (MOBILE_APP_PLAN.md 4.3). The OS decides when this runs (>= 15 min, only with
 * battery/network, and some vendors kill it): we never rely on it. Notifications are scheduled
 * hours ahead by every sync, so a late or missing background run does not lose alerts.
 *
 * defineTask must execute at module scope, so this file is imported by the root layout.
 */
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { syncAll } from "../sync";

export const SYNC_TASK = "uv-forecast-sync";

TaskManager.defineTask(SYNC_TASK, async () => {
  try {
    const r = await syncAll();
    return r.ok ? BackgroundTask.BackgroundTaskResult.Success : BackgroundTask.BackgroundTaskResult.Failed;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerBackgroundSync(): Promise<void> {
  try {
    if (!(await TaskManager.isTaskRegisteredAsync(SYNC_TASK))) {
      await BackgroundTask.registerTaskAsync(SYNC_TASK, { minimumInterval: 60 });
    }
  } catch {
    /* unsupported environment (Expo Go / web / restricted device): foreground sync still works */
  }
}
