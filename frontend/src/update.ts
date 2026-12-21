// Manual update: compare the entry script of the page being served now with the one this tab runs.
// Vite fingerprints the bundle (assets/index-<hash>.js), so a different name means a new deploy.
const ENTRY = /\/assets\/index-[\w-]+\.js/;

export function entryOf(html: string): string | null {
  return html.match(ENTRY)?.[0] ?? null;
}

export function runningEntry(doc: Document = document): string | null {
  for (const s of Array.from(doc.scripts)) {
    const m = s.src.match(ENTRY);
    if (m) return m[0];
  }
  return null;
}

export type UpdateResult = "updated" | "current" | "offline";

export async function applyUpdate(): Promise<void> {
  const regs = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistrations() : [];
  await Promise.all(regs.map((r) => r.unregister()));
  if ("caches" in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
  location.reload();
}

/** Looks for a newer deploy; when there is one, drops the caches and reloads the page. */
export async function checkForUpdate(): Promise<UpdateResult> {
  try {
    const res = await fetch(`/?v=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return "offline";
    const latest = entryOf(await res.text());
    const mine = runningEntry();
    if (latest && mine && latest !== mine) {
      await applyUpdate();
      return "updated";
    }
    return "current";
  } catch {
    return "offline";
  }
}
