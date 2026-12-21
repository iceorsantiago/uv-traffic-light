import { BarChart3, Clock, Info, MapPinned, MessageSquare, SlidersHorizontal, Sun, UserRound } from "lucide-react";
import { useActiveSection } from "../hooks";
import { LIGHT_ES, classify } from "../uvmath";

export const SECTIONS = [
  { id: "hoy", label: "Hoy", icon: Sun },
  { id: "horas", label: "Horas", icon: Clock },
  { id: "explora", label: "Explora", icon: SlidersHorizontal },
  { id: "campus", label: "Campus", icon: MapPinned },
  { id: "sms", label: "SMS", icon: MessageSquare },
  { id: "perfil", label: "Perfil", icon: UserRound },
  { id: "datos", label: "Datos", icon: Info },
] as const;

const go = (id: string) => (e: React.MouseEvent) => {
  e.preventDefault();
  document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
};

interface NavProps {
  uvi: number | null;
  refreshing: boolean;
  /** The logo is the only control of the top bar: it looks for a new version and reloads the readings. */
  onRefresh: () => void;
}

export default function Nav({ uvi, refreshing, onRefresh }: NavProps) {
  const active = useActiveSection(SECTIONS.map((s) => s.id));
  const level = uvi === null ? null : classify(uvi);
  return (
    <>
      <header className="nav">
        <div className="wrap nav-in">
          <button
            type="button"
            className="brand"
            onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); onRefresh(); }}
            aria-label="UV Willak: toque para actualizar los datos"
            aria-busy={refreshing}
          >
            <img src="/brand/uv-willak-icon-96.png" width={34} height={34} alt="" className={`brand-mark${refreshing ? " spin" : ""}`} style={{ borderRadius: 9 }} />
            <span className="brand-name">UV <em>WILLAK</em></span>
          </button>
          <nav aria-label="Secciones" className="nav-links">
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`} onClick={go(s.id)} className={active === s.id ? "active" : ""} aria-current={active === s.id ? "true" : undefined}>
                {s.label}
              </a>
            ))}
          </nav>
          <div className="nav-right">
            {level && (
              <span className={`live-chip ${level.light}`} role="status" aria-label={`UV ahora ${uvi?.toFixed(1)}, ${LIGHT_ES[level.light]}`}>
                <i /> UV {uvi?.toFixed(1)} · {LIGHT_ES[level.light]}
              </span>
            )}
            <a href="#perfil" onClick={go("perfil")} className="btn btn-primary btn-sm profile-cta" aria-label="Mi perfil"><UserRound size={18} aria-hidden /><span>Mi perfil</span></a>
          </div>
        </div>
      </header>

      <nav className="dock" aria-label="Secciones (móvil)">
        {SECTIONS.slice(0, 5).map((s) => {
          const Icon = s.icon;
          return (
            <a key={s.id} href={`#${s.id}`} onClick={go(s.id)} className={active === s.id ? "active" : ""} aria-current={active === s.id ? "true" : undefined}>
              <Icon size={20} aria-hidden /> <span>{s.label}</span>
            </a>
          );
        })}
        <a href="#perfil" onClick={go("perfil")} className={active === "perfil" || active === "datos" ? "active" : ""}>
          <BarChart3 size={20} aria-hidden /> <span>Más</span>
        </a>
      </nav>
    </>
  );
}
