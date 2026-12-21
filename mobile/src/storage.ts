import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import type { Cached } from "./api/types";

/** Reads never throw: a corrupt or missing entry just means "no cache". */
export async function loadJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function saveJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable: the app keeps working in memory */
  }
}

export const KEYS = {
  current: "cache:current",
  forecast: "cache:forecast",
  meta: "cache:meta",
  profile: "profile",
  prefs: "prefs",
  place: "place",
} as const;

export const loadCached = <T,>(key: string) => loadJson<Cached<T>>(key);
export const saveCached = <T,>(key: string, data: T, fetchedAt = Date.now()) =>
  saveJson(key, { data, fetchedAt } satisfies Cached<T>);

/**
 * Anonymous install identity (MOBILE_APP_PLAN.md 6.2): a random UUID in the secure store.
 * No phone number, no account. It is NOT sent to the server in this MVP.
 */
export async function getDeviceId(): Promise<string> {
  try {
    const existing = await SecureStore.getItemAsync("deviceId");
    if (existing) return existing;
    const id = Crypto.randomUUID();
    await SecureStore.setItemAsync("deviceId", id);
    return id;
  } catch {
    return "unavailable";
  }
}
