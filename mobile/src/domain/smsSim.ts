/** Helpers for the in-app SMS simulator (calls the same message handler the real SMS gateway uses). */
export const SMS_MAX_CHARS = 160;
export const SMS_EXAMPLES = ["UV", "HORA", "AYUDA", "UB"] as const;

export interface SimReply { reply: string; chars: number }

/** Pseudonymous sender id: the server only needs a 7+ char string and hashes it; no real phone number is ever sent. */
export const simSender = (deviceId: string): string => `app-${(deviceId || "anon").replace(/[^a-zA-Z0-9]/g, "").slice(0, 12).padEnd(6, "0")}`;

export const withinSmsLimit = (reply: string): boolean => reply.length <= SMS_MAX_CHARS;
