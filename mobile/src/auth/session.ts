import * as SecureStore from "expo-secure-store";
import { ApiError } from "../api/client";
import { API_BASE, FETCH_TIMEOUT_MS } from "../config";

export interface AuthUser {
  id: number;
  email: string;
  display_name: string;
}
interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: AuthUser;
}
export interface Session {
  access: string;
  refresh: string;
  accessExp: number; // epoch ms
  user: AuthUser;
}

const KEY = "session";
const SKEW_MS = 30_000;
export const MIN_PASSWORD = 8;

export function validateCredentials(email: string, password: string, name?: string): string | null {
  if (name !== undefined && !name.trim()) return "Escriba su nombre.";
  if (!/^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$/.test(email.trim())) return "Escriba un correo válido.";
  if (password.length < MIN_PASSWORD) return `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`;
  return null;
}

export function friendlyError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 401) return "Correo o contraseña incorrectos.";
    if (e.status === 409) return "Ese correo ya está registrado. Inicie sesión.";
    if (e.status === 429) return "Demasiados intentos. Espere unos minutos e intente de nuevo.";
    if (e.status === 422) return "Revise los datos: correo válido y contraseña de 8 o más caracteres.";
    if (e.message === "timeout") return "El servidor tardó en responder. Intente de nuevo en un minuto.";
    if (e.message === "network") return "Sin conexión. Conéctese a internet para continuar.";
  }
  return "No se pudo completar la solicitud. Intente de nuevo.";
}

async function send<T>(method: "POST" | "DELETE", path: string, body?: unknown, access?: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(access ? { Authorization: `Bearer ${access}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new ApiError(`HTTP ${res.status}`, res.status);
    return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(e instanceof Error && e.name === "AbortError" ? "timeout" : "network");
  } finally {
    clearTimeout(timer);
  }
}

const toSession = (r: TokenResponse, now = Date.now()): Session => ({
  access: r.access_token,
  refresh: r.refresh_token,
  accessExp: now + r.expires_in * 1000,
  user: r.user,
});

export async function loadSession(): Promise<Session | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    const s = raw ? (JSON.parse(raw) as Session) : null;
    return s && s.access && s.refresh && s.user ? s : null;
  } catch {
    return null;
  }
}

async function saveSession(s: Session): Promise<void> {
  await SecureStore.setItemAsync(KEY, JSON.stringify(s));
}

export async function clearSession(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch {
    /* nothing stored */
  }
}

export async function register(email: string, password: string, displayName: string): Promise<Session> {
  const r = await send<TokenResponse>("POST", "/api/auth/register", { email: email.trim(), password, display_name: displayName.trim() });
  const s = toSession(r);
  await saveSession(s);
  return s;
}

export async function login(email: string, password: string): Promise<Session> {
  const s = toSession(await send<TokenResponse>("POST", "/api/auth/login", { email: email.trim(), password }));
  await saveSession(s);
  return s;
}

/**
 * Restores the stored session. Rotation makes each refresh token single-use, so a rejected refresh (401)
 * ends the session, while a network failure keeps it (the app is offline-first).
 */
export async function restore(now = Date.now()): Promise<Session | null> {
  const s = await loadSession();
  if (!s || s.accessExp - SKEW_MS > now) return s;
  try {
    const next = toSession(await send<TokenResponse>("POST", "/api/auth/refresh", { refresh_token: s.refresh }), now);
    await saveSession(next);
    return next;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      await clearSession();
      return null;
    }
    return s;
  }
}

export async function logout(s: Session): Promise<void> {
  await clearSession();
  try {
    await send("POST", "/api/auth/logout", { refresh_token: s.refresh });
  } catch {
    /* best effort: the token also expires by itself */
  }
}

export async function deleteAccount(s: Session): Promise<void> {
  const fresh = (await restore()) ?? s;
  await send("DELETE", "/api/auth/me", undefined, fresh.access);
  await clearSession();
}
