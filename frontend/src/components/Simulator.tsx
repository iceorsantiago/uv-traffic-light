import { useEffect, useRef, useState } from "react";
import { Send, Signal, Wifi } from "lucide-react";
import { get, send } from "../api";

interface Msg { who: "me" | "bot"; text: string; via?: string }
const QUICK = ["UV", "UB", "HORA", "AYUDA", "CULTIVO maiz", "ETAPA floracion", "PIEL 2", "ALERTA SI"];

/** Phone simulator: sends exactly what the Twilio webhook / ESP32 gateway would send. */
export default function Simulator({ defaultPhone }: { defaultPhone: string }) {
  const [phone, setPhone] = useState(defaultPhone || "+593990000000");
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const [log, setLog] = useState<Msg[]>([{ who: "bot", text: "Hola. Escriba «UV» y le responderé con el semáforo. Si se equivoca (por ejemplo «UB»), igual le entiendo." }]);
  const lastOut = useRef(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [log, typing]);

  // Show proactive alerts delivered to this number's outbox.
  useEffect(() => {
    lastOut.current = 0;
    const t = setInterval(async () => {
      try {
        const r = await get<{ id: number; body: string; via: string }[]>(
          `/api/simulator/outbox?phone=${encodeURIComponent(phone)}&since_id=${lastOut.current}`
        );
        if (r.data.length) {
          lastOut.current = Math.max(...r.data.map((m) => m.id));
          setLog((l) => [...l, ...r.data.map((m): Msg => ({ who: "bot", text: m.body, via: `alerta ${m.via}` }))]);
        }
      } catch { /* offline */ }
    }, 10000);
    return () => clearInterval(t);
  }, [phone]);

  async function submit(msg: string) {
    if (!msg.trim() || typing) return;
    setLog((l) => [...l, { who: "me", text: msg }]);
    setText("");
    setTyping(true);
    try {
      const r = await send<{ reply: string; chars: number }>("POST", "/api/messages/simulate", { phone, text: msg });
      await new Promise((res) => setTimeout(res, 450)); // let the typing dots be seen
      setLog((l) => [...l, { who: "bot", text: r.reply, via: `${r.chars}/160 caracteres` }]);
    } catch {
      setLog((l) => [...l, { who: "bot", text: "Sin conexión con el servidor." }]);
    } finally {
      setTyping(false);
    }
  }

  return (
    <div className="sms-grid">
      <div className="sms-copy">
        <h3>Así responde el servidor</h3>
        <p className="lead">
          En el campo basta enviar <b>UV</b>: el servidor responde en menos de 160 caracteres, sin tildes (así cabe en un solo SMS) y
          aun si escribe mal.
        </p>
        <ul className="ticks">
          <li><b>UB</b>, <b>VU</b> o <b>hola</b> también responden el UV.</li>
          <li><b>HORA</b> indica las mejores horas para trabajar.</li>
          <li><b>CULTIVO maiz</b>, <b>ETAPA floracion</b> y <b>PIEL 2</b> personalizan la respuesta.</li>
        </ul>
        <label className="field">Número simulado
          <input value={phone} inputMode="tel" onChange={(e) => setPhone(e.target.value)} />
        </label>
      </div>

      <div className="device" aria-label="Simulador de teléfono">
        <div className="device-bar"><span>09:41</span><span className="device-icons"><Signal size={13} aria-hidden /><Wifi size={13} aria-hidden /></span></div>
        <div className="device-head"><i className="avatar">UV</i><div><b>UV Willak</b><small>SMS / WhatsApp · en línea</small></div></div>
        <div className="device-log" ref={box} aria-live="polite">
          {log.map((m, i) => (
            <div key={i} className={`bubble ${m.who}`}>
              {m.text}
              {m.via && <small>{m.via}</small>}
            </div>
          ))}
          {typing && <div className="bubble bot typing" aria-label="Escribiendo"><i /><i /><i /></div>}
        </div>
        <div className="chips scroll">
          {QUICK.map((q) => <button key={q} type="button" className="chip btn-chip" onClick={() => submit(q)}>{q}</button>)}
        </div>
        <form className="device-send" onSubmit={(e) => { e.preventDefault(); submit(text); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Escriba un mensaje…" aria-label="Mensaje" maxLength={160} />
          <button type="submit" aria-label="Enviar" disabled={typing}><Send size={18} aria-hidden /></button>
        </form>
      </div>
    </div>
  );
}
