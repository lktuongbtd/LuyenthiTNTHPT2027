"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, getToken, setToken, getApiUrl, loadConfig } from "@/lib/client";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: "student" | "teacher";
  classIds: string[];
}

interface AuthCtx {
  user: SessionUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: SessionUser | null) => void;
  /** lưu phiên sau khi đăng nhập/đăng ký */
  signIn: (token: string, u: SessionUser) => void;
}
const Auth = createContext<AuthCtx>({ user: null, loading: true, refresh: async () => {}, logout: async () => {}, setUser: () => {}, signIn: () => {} });
export const useAuth = () => useContext(Auth);

type ToastKind = "success" | "error" | "info";
interface Toast {
  id: number;
  kind: ToastKind;
  text: string;
}
const ToastCtx = createContext<(text: string, kind?: ToastKind) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function Providers({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const refresh = useCallback(async () => {
    await loadConfig();
    if (!getToken() || !getApiUrl()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const r = await api<{ user: SessionUser | null }>("auth.me");
      setUser(r.user);
      if (!r.user) setToken("");
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    refresh();
    const h = () => setUser(null);
    window.addEventListener("ltt-logout", h);
    return () => window.removeEventListener("ltt-logout", h);
  }, [refresh]);

  const logout = useCallback(async () => {
    setToken("");
    setUser(null);
  }, []);

  const toast = useCallback((text: string, kind: ToastKind = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3500);
  }, []);

  return (
    <Auth.Provider
      value={{
        user,
        loading,
        refresh,
        logout,
        setUser,
        signIn: (t, u) => {
          setToken(t);
          setUser(u);
        },
      }}
    >
      <ToastCtx.Provider value={toast}>
        {children}
        <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[100] flex flex-col items-center gap-2 px-3 sm:bottom-6 sm:items-end sm:pr-6" aria-live="polite">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto max-w-md animate-fadeUp rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${t.kind === "success" ? "bg-emerald-600" : t.kind === "error" ? "bg-rose-600" : "bg-slate-800"}`}
            >
              {t.text}
            </div>
          ))}
        </div>
      </ToastCtx.Provider>
    </Auth.Provider>
  );
}
