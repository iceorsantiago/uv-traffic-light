import { useState } from "react";
import { send, type Meta, type Profile as P } from "../api";

export interface LocalProfile extends P { phone: string }

export const EMPTY: LocalProfile = {
  phone: "", crop: null, stage: null, skin_type: null, lang: "es", alerts: false, alert_threshold: "red",
};

interface Props { meta: Meta | null; value: LocalProfile; onSave: (p: LocalProfile) => void }

export default function Profile({ meta, value, onSave }: Props) {
  const [p, setP] = useState(value);
  const [msg, setMsg] = useState<string>("");
  const set = <K extends keyof LocalProfile>(k: K, v: LocalProfile[K]) => setP((s) => ({ ...s, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    try {
      if (p.phone.trim()) {
        await send("PUT", "/api/farmers", {
          phone: p.phone, crop: p.crop, stage: p.stage, skin_type: p.skin_type,
          lang: p.lang, alerts: p.alerts, alert_threshold: p.alert_threshold,
        });
      }
      if (p.alerts && "Notification" in window && Notification.permission === "default") {
        await Notification.requestPermission();
      }
      onSave(p);
      setMsg(p.phone.trim()
        ? "Perfil guardado. Ahora puede enviar «UV» por SMS o WhatsApp con este número."
        : "Guardado solo en este dispositivo (sin número no se vincula al SMS).");
    } catch {
      setMsg("No se pudo guardar en el servidor. Revise el número (con código de país) e intente de nuevo.");
    }
  }

  return (
    <form className="panel form" onSubmit={save}>
      <p className="note">Configure esto con internet; luego, en el campo, basta enviar «UV» por SMS.</p>

      <label>Número de celular (con código de país)
        <input inputMode="tel" placeholder="+593 99 123 4567" value={p.phone} onChange={(e) => set("phone", e.target.value)} />
      </label>
      <label>Cultivo
        <select value={p.crop ?? ""} onChange={(e) => set("crop", e.target.value || null)}>
          <option value="">— ninguno —</option>
          {meta && Object.entries(meta.crops).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label>Etapa del cultivo
        <select value={p.stage ?? ""} onChange={(e) => set("stage", e.target.value || null)}>
          <option value="">— ninguna —</option>
          {meta && Object.entries(meta.stages).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label>Tipo de piel (Fitzpatrick)
        <select value={p.skin_type ?? ""} onChange={(e) => set("skin_type", e.target.value ? Number(e.target.value) : null)}>
          <option value="">— no indicar —</option>
          {meta && Object.entries(meta.skin_types).map(([k, v]) => <option key={k} value={k}>{k} · {v}</option>)}
        </select>
      </label>
      <fieldset className="lang-switch">
        <legend>Idioma</legend>
        <div role="radiogroup" aria-label="Idioma">
          <button type="button" role="radio" aria-checked={p.lang === "es"} className={p.lang === "es" ? "on" : ""} onClick={() => set("lang", "es")}>
            {p.lang === "es" ? "✓ " : ""}Español
          </button>
          {/* UI ready for Kichwa (item L-01); nothing is translated or sent to the server until the native-speaker review is done. */}
          <button type="button" role="radio" aria-checked={false} aria-disabled="true" disabled className="soon">
            Kichwa <span className="soon-tag">Próximamente</span>
          </button>
        </div>
      </fieldset>
      <label className="check">
        <input type="checkbox" checked={p.alerts} onChange={(e) => set("alerts", e.target.checked)} />
        Quiero alertas cuando el UV suba (opcional)
      </label>
      {p.alerts && (
        <label>Avisarme desde
          <select value={p.alert_threshold} onChange={(e) => set("alert_threshold", e.target.value as "yellow" | "red")}>
            <option value="yellow">Amarillo (precaución)</option>
            <option value="red">Rojo (riesgo alto)</option>
          </select>
        </label>
      )}
      <p className="note">
        Privacidad: guardamos su número solo como código cifrado (hash). El número real se conserva únicamente mientras
        tenga las alertas activadas.
      </p>
      <button className="btn btn-primary" type="submit">Guardar perfil</button>
      {msg && <p role="status" className="status">{msg}</p>}
    </form>
  );
}
