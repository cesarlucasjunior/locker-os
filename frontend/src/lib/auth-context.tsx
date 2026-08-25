"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./api";
import { tokenStore } from "./token-store";
import type { AuthenticatedUser } from "./types";

interface AuthContextValue {
  user: AuthenticatedUser | null;
  loading: boolean;
  login: (email: string, password: string, tenantSlug?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    async function restoreSession() {
      if (tokenStore.getAccessToken()) {
        const me = await api.me().catch(() => null);
        setUser(me);
      }
      setLoading(false);
    }
    void restoreSession();
  }, []);

  const login = useCallback(
    async (email: string, password: string, tenantSlug?: string) => {
      await api.login(email, password, tenantSlug);
      const me = await api.me();
      setUser(me);
      // SUPER_ADMIN não tem tenant — condomínios/lockers/entregas exigem um.
      router.push(me.role === "SUPER_ADMIN" ? "/backoffice" : "/dashboard");
    },
    [router],
  );

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
    router.push("/login");
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth precisa estar dentro de <AuthProvider>");
  return ctx;
}
