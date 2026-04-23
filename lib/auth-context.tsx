import React, { createContext, useContext } from "react";
import { useAuth } from "@/hooks/use-auth";

type AuthContextValue = ReturnType<typeof useAuth>;

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Provides a single shared instance of useAuth to the entire app tree.
 * This prevents multiple instances of the hook from getting out of sync.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

/**
 * Use the shared auth context. Must be used within AuthProvider.
 */
export function useSharedAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useSharedAuth must be used within AuthProvider");
  return ctx;
}
