import { useEffect, useRef } from "react";
import L from "leaflet";
import type { Current, Meta } from "../api";

const COLOR = { green: "#299501", yellow: "#F7B500", red: "#D90011" } as const;

export default function CampusMap({ meta, current }: { meta: Meta | null; current: Current | null }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!el.current || !meta || map.current) return;
    map.current = L.map(el.current).setView([meta.location.lat, meta.location.lon], 15);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => { map.current?.remove(); map.current = null; };
  }, [meta]);

  useEffect(() => {
    if (!meta || !current || !layer.current) return;
    layer.current.clearLayers();
    const c = COLOR[current.level.light];
    L.circle([meta.location.lat, meta.location.lon], { radius: 450, color: c, fillColor: c, fillOpacity: 0.3 })
      .bindPopup(`<b>${meta.location.name}</b><br/>UV ${current.uvi.toFixed(1)} · ${current.level.light_es}<br/>${current.health_advice}`)
      .addTo(layer.current);
    L.circleMarker([meta.location.lat, meta.location.lon], { radius: 9, color: "#fff", fillColor: c, fillOpacity: 1, weight: 3 })
      .addTo(layer.current);
  }, [meta, current]);

  return (
    <div className="panel">
      {meta ? <div ref={el} className="map" aria-label="Mapa del campus con el semáforo UV actual" /> : <p>Cargando…</p>}
      <p className="note">
        El color indica el UV actual en el punto de referencia ({meta?.location.lat.toFixed(4)}, {meta?.location.lon.toFixed(4)}).
        La radiación UV varía poco dentro del campus; lo que cambia es la sombra disponible en cada zona (residencias,
        comedores, laboratorios y aulas).
      </p>
    </div>
  );
}
