/**
 * Build the sms: URL that opens the native composer pre-filled with "UV" (MOBILE_APP_PLAN.md 4.5).
 * Returns null when no gateway number is configured so the UI can hide the button instead of
 * pointing at nothing. The separator differs by platform: "?body=" on Android, "&body=" on iOS.
 */
export type Os = "android" | "ios";

export function sanitizeNumber(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7) return "";
  return (trimmed.startsWith("+") ? "+" : "") + digits;
}

export function buildSmsUrl(gatewayNumber: string, os: Os, body = "UV"): string | null {
  const number = sanitizeNumber(gatewayNumber);
  if (!number) return null;
  const sep = os === "ios" ? "&" : "?";
  return `sms:${number}${sep}body=${encodeURIComponent(body)}`;
}
