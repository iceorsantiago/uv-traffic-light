import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as session from "../auth/session";
import type { AuthUser, Session } from "../auth/session";
import { loadJson, saveJson } from "../storage";

const SKIPPED = "auth:skipped";

interface Ctx {
  /** false until the stored session has been read */
  ready: boolean;
  user: AuthUser | null;
  /** the user chose "continue without an account" */
  skipped: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
  removeAccount: () => Promise<void>;
  skip: () => void;
}

const AuthCtx = createContext<Ctx | null>(null);

export function useAuth(): Ctx {
  const c = useContext(AuthCtx);
  if (!c) throw new Error("useAuth must be used inside <AuthProvider>");
  return c;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [sess, setSess] = useState<Session | null>(null);
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    (async () => {
      const [s, sk] = await Promise.all([session.restore(), loadJson<boolean>(SKIPPED)]);
      setSess(s);
      setSkipped(sk === true);
      setReady(true);
    })();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => setSess(await session.login(email, password)), []);
  const signUp = useCallback(async (email: string, password: string, name: string) => setSess(await session.register(email, password, name)), []);
  const signOut = useCallback(async () => {
    if (sess) await session.logout(sess);
    setSess(null);
  }, [sess]);
  const removeAccount = useCallback(async () => {
    if (sess) await session.deleteAccount(sess);
    setSess(null);
  }, [sess]);
  const skip = useCallback(() => {
    setSkipped(true);
    saveJson(SKIPPED, true);
  }, []);

  const value = useMemo<Ctx>(
    () => ({ ready, user: sess?.user ?? null, skipped, signIn, signUp, signOut, removeAccount, skip }),
    [ready, sess, skipped, signIn, signUp, signOut, removeAccount, skip],
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
