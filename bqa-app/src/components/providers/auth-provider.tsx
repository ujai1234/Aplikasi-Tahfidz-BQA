"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, clearToken, getToken, getSessionTimeRemainingMs, type PublicUser } from "@/lib/api";
import { useSession, signOut as betterSignOut } from "@/lib/auth-client";
import { allowSignInAfterReload, beginLogout, isLogoutPending } from "@/lib/tab-session";

interface AuthContextValue {
  user: PublicUser | null;
  loading: boolean;
  isAdmin: boolean;
  isKepsek: boolean;
  login: (usernameOrEmail: string, password: string) => Promise<PublicUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [legacyUser, setLegacyUser] = useState<PublicUser | null>(null);
  const [legacyLoading, setLegacyLoading] = useState(true);
  const [logoutState, setLogoutState] = useState<"idle" | "pending" | "retry">("idle");
  const logoutInFlight = useRef(false);
  
  // Better Auth session hook
  const { data: session, isPending: sessionPending } = useSession();

  const logout = useCallback(async () => {
    if (logoutInFlight.current) return;
    logoutInFlight.current = true;
    beginLogout();
    setLogoutState("pending");
    setLegacyUser(null);
    queryClient.clear();
    try {
      const result = await betterSignOut({ fetchOptions: { timeout: 8000, cache: "no-store" } });
      if (result.error || !result.data?.success) throw new Error("Sign-out was not acknowledged.");
      allowSignInAfterReload();
      window.location.replace("/login");
    } catch {
      logoutInFlight.current = false;
      setLogoutState("retry");
    }
  }, [queryClient]);

  useEffect(() => {
    const hide = (event: PageTransitionEvent) => {
      if (event.persisted) document.documentElement.dataset.tahfidzHistoryHidden = "1";
    };
    const recheck = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", recheck);
    return () => {
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", recheck);
    };
  }, []);

  useEffect(() => {
    if (isLogoutPending()) {
      queueMicrotask(() => {
        if (!logoutInFlight.current) setLogoutState("retry");
      });
      return;
    }

    // If we already have a JWT token (from manual login or previous google login), use it
    if (getToken()) {
      api.auth
        .me()
        .then((res) => { if (!isLogoutPending()) setLegacyUser(res.user); })
        .catch(() => {
          clearToken();
          setLegacyUser(null);
        })
        .finally(() => setLegacyLoading(false));
      return;
    }

    // If no JWT token but there's a better-auth Google session,
    // exchange it for a JWT token via the dedicated endpoint.
    if (session?.user && !sessionPending) {
      api.auth
        .googleToken()
        .then((res) => {
          if (isLogoutPending()) return;
          setLegacyUser(res.user);
          setLegacyLoading(false);
        })
        .catch((err) => {
          if (isLogoutPending()) return;
          // Email not registered in Tahfidz system — show a helpful message
          const msg = err?.message || "Email Google Anda belum terdaftar di sistem";
          toast.error(msg);
          setLegacyUser(null);
          setLegacyLoading(false);
          // Sign out of better-auth so user can try again
          betterSignOut().catch(() => {});
        });
      return;
    }

    // No token and no Google session = not logged in
    if (!sessionPending) {
      queueMicrotask(() => setLegacyLoading(false));
    }
  }, [session?.user, sessionPending]);

  const warningShownRef = useRef(false);

  // Periodic session check only if using legacy token (not Better Auth)
  useEffect(() => {
    if (!legacyUser || session?.user) return;

    const interval = setInterval(() => {
      const remaining = getSessionTimeRemainingMs();
      
      if (remaining <= 0 || !getToken()) {
        logout();
        toast.error("Sesi Anda telah berakhir. Silakan login kembali.");
      } else if (remaining <= 60000 && !warningShownRef.current) {
        warningShownRef.current = true;
        toast.warning("Sesi Anda akan berakhir dalam 1 menit", {
          id: "session-warning",
          duration: 5000,
          action: {
            label: "Perpanjang",
            onClick: () => {
              api.auth.refresh().then(() => {
                toast.success("Sesi berhasil diperpanjang");
                warningShownRef.current = false;
              }).catch(() => {
                toast.error("Gagal memperpanjang sesi");
                logout();
              });
            },
          },
        });
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [legacyUser, session?.user, logout]);

  const login = useCallback(
    async (usernameOrEmail: string, password: string) => {
      const res = await api.auth.login(usernameOrEmail, password);
      if (isLogoutPending()) throw new Error("Selesaikan keluar dari akun sebelum masuk lagi.");
      setLegacyUser(res.user);
      return res.user;
    },
    []
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: legacyUser,
      loading: legacyLoading || sessionPending,
      isAdmin: legacyUser?.role === "Admin",
      isKepsek: legacyUser?.role === "Kepsek",
      login,
      logout,
    }),
    [legacyUser, legacyLoading, sessionPending, login, logout]
  );

  return (
    <AuthContext.Provider value={value}>
      {logoutState === "idle" ? children : (
        <main className="mx-auto grid min-h-screen max-w-md content-center gap-3 p-6 text-center">
          <h1 className="text-xl font-semibold">Keluar dari Tahfidz</h1>
          {logoutState === "pending" ? (
            <p role="status">Sedang menutup sesi...</p>
          ) : (
            <>
              <p role="alert">Tampilan sudah dikunci, tetapi sesi di server belum dipastikan berakhir. Coba keluar lagi.</p>
              <button type="button" className="rounded-xl bg-emerald-700 px-4 py-2 font-semibold text-white" onClick={logout}>
                Coba keluar lagi
              </button>
            </>
          )}
        </main>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider");
  return ctx;
}
