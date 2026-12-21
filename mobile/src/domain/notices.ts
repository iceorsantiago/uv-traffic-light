/** Texts of the short "watermark" that fades after an update or a locate (see components/Notice.tsx). */
export type LocateResult = "ok" | "outside" | "denied" | "unavailable" | "locating" | "off" | null;

export const UPDATED = "Actualizado";
export const UPDATE_FAILED = "Sin conexión · datos guardados";

export function locateNotice(status: LocateResult): string {
  switch (status) {
    case "outside": return "Fuera de la zona de servicio";
    case "denied": return "Sin permiso de ubicación";
    case "unavailable": return "Sin señal GPS";
    default: return "Reubicado";
  }
}
