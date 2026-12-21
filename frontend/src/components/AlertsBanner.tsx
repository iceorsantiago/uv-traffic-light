import { useEffect, useState } from "react";
import { get, type AlertEvent } from "../api";

const seenKey = "alerts:lastSeen";

function lastSeen(): number {
  try { return Number(localStorage.getItem(seenKey) ?? 0); } catch { return 0; }
}

/** In-app alerts: shows a banner (and a browser notification if permitted) when the UV level rises. */
export default function AlertsBanner() {
  const [alert, setAlert] = useState<AlertEvent | null>(null);

  useEffect(() => {
    let alive = true;
    async function poll() {
      try {
        const r = await get<AlertEvent[]>(`/api/alerts/latest?since_id=${lastSeen()}`);
        const fresh = r.data.filter((a) => a.light !== "green" && !a.message.startsWith("UV bajo"));
        if (!alive || r.offline || !fresh.length) return;
        const top = fresh[0];
        setAlert(top);
        try { localStorage.setItem(seenKey, String(top.id)); } catch { /* ignore */ }
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("UV Willak", { body: top.message });
        }
      } catch { /* offline: stay silent */ }
    }
    poll();
    const t = setInterval(poll, 60000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  if (!alert) return null;
  return (
    <div className={`alert-banner ${alert.light}`} role="alert">
      <span>{alert.message}</span>
      <button onClick={() => setAlert(null)} aria-label="Cerrar alerta">×</button>
    </div>
  );
}
