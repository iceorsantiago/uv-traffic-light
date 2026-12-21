import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { get, type Current, type Forecast, type Meta } from "./api";
import { useNow } from "./hooks";
import { checkForUpdate } from "./update";
import About from "./components/About";
import AlertsBanner from "./components/AlertsBanner";
import Explorer from "./components/Explorer";
import Hero from "./components/Hero";
import Hours from "./components/Hours";
import Nav from "./components/Nav";
import Profile, { EMPTY, type LocalProfile } from "./components/Profile";
import Section from "./components/Section";
import Simulator from "./components/Simulator";
import Today from "./components/Today";

// Leaflet is heavy: load the map only when the user gets near it.
const CampusMap = lazy(() => import("./components/CampusMap"));

function loadProfile(): LocalProfile {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem("profile") ?? "{}") }; } catch { return EMPTY; }
}

const scrollTo = (id: string) =>
  document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });

export default function App() {
  const [current, setCurrent] = useState<Current | null>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const nowMs = useNow(); // device clock, once a minute: moves the sun and ages the reading (S-01)
  const [profile, setProfile] = useState<LocalProfile>(loadProfile);

  // `fresh` (the logo) asks the server to skip its 10-minute cache; the automatic refresh keeps using it.
  const refresh = useCallback(async (fresh = false) => {
    const q = fresh ? "?fresh=1" : "";
    try {
      const [c, f] = await Promise.all([get<Current>(`/api/uv/current${q}`), get<Forecast>(`/api/uv/forecast${q}`)]);
      setCurrent(c.data); setForecast(f.data); setOffline(c.offline || f.offline); setError(false);
      // An offline answer comes from the cache: keep the time of the last REAL fetch so its age stays honest.
      if (!c.offline) setFetchedAt(Date.now());
    } catch { setError(true); }
  }, []);

  // The logo (top-left) is the only manual control: look for a new deploy (reloads by itself), then refetch the readings.
  const onLogo = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      if ((await checkForUpdate()) === "updated") return;
      await refresh(true);
    } finally { setRefreshing(false); }
  }, [refresh, refreshing]);

  useEffect(() => {
    get<Meta>("/api/meta").then((r) => setMeta(r.data)).catch(() => {});
    refresh();
    const t = setInterval(() => { void refresh(); }, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [refresh]);

  const saveProfile = (p: LocalProfile) => {
    setProfile(p);
    try { localStorage.setItem("profile", JSON.stringify(p)); } catch { /* ignore */ }
  };
  const pickSkin = (n: number) => saveProfile({ ...profile, skin_type: n });
  const nowHour = current ? Number(current.time.slice(11, 13)) : new Date().getHours();

  return (
    <>
      <Nav uvi={current?.uvi ?? null} refreshing={refreshing} onRefresh={onLogo} />
      <main>
        <Hero current={current} offline={offline} fetchedAt={fetchedAt} nowMs={nowMs} skin={profile.skin_type} onGo={scrollTo} />
        <div className="wrap banners">
          <AlertsBanner />
          {current?.stale && <div className="badge warn">El proveedor de datos no respondió; dato no actualizado.</div>}
          {error && !current && (
            <div className="badge warn" role="status">No se pudo obtener el índice UV. Revise su conexión y toque el logo (arriba a la izquierda) para reintentar.</div>
          )}
        </div>

        <Section id="hoy" label="Hoy" title="Tu semáforo UV" lead="Un color, un número y qué hacer ahora, para tu piel y para tus cultivos.">
          {current ? <Today current={current} meta={meta} skin={profile.skin_type} crop={profile.crop} stage={profile.stage} onSkin={pickSkin} />
            : <div className="panel skeleton">Cargando datos de radiación UV…</div>}
        </Section>

        <Section id="horas" label="Horas" title="Mejores horas para el sol" lead="El UV cambia durante el día. Elige cuándo trabajar al aire libre." tone="white">
          {forecast ? <Hours forecast={forecast} nowHour={nowHour} skin={profile.skin_type} />
            : <div className="panel skeleton">Cargando pronóstico…</div>}
        </Section>

        <Section id="explora" label="Explora" title="¿Y si el UV fuera…?" lead="Mueve el sol y mira cómo cambia el semáforo, el consejo y el tiempo hasta quemarse.">
          <Explorer liveUvi={current?.uvi ?? null} skin={profile.skin_type} />
        </Section>

        <Section id="campus" label="Campus" title="Yachay Tech, en el mapa" lead="El color del círculo es el UV actual en el punto de referencia del campus." tone="white">
          <Suspense fallback={<div className="panel skeleton">Cargando mapa…</div>}>
            <CampusMap meta={meta} current={current} />
          </Suspense>
        </Section>

        <Section id="sms" label="SMS" title="Sin internet, con un mensaje" lead="El modo PULL: el agricultor pregunta, el servidor responde. Pruébalo aquí.">
          <Simulator defaultPhone={profile.phone} />
        </Section>

        <Section id="perfil" label="Perfil" title="Personaliza tu semáforo" lead="Configúralo con internet; luego, en el campo, basta enviar «UV»." tone="white">
          <Profile meta={meta} value={profile} onSave={saveProfile} />
        </Section>

        <Section id="datos" label="Datos" title="Transparencia ante todo" lead="Qué sabemos, qué no, y cómo cuidamos tu información.">
          <About current={current} />
        </Section>
      </main>
    </>
  );
}
