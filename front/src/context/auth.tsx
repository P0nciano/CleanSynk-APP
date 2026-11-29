import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { clearStoredToken, getStoredToken, saveToken, saveUser, getStoredUser, clearStoredUser } from "../lib/auth";
import { login as loginRequest, type AuthUser } from "../lib/api";

type AuthContextValue = {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  signIn: (email: string, senha: string) => Promise<AuthUser>;
  signOut: () => Promise<void>;
  atualizarUsuario: (dados: AuthUser) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Momento (ms) em que o JWT vence, lido do próprio token; token ilegível conta como vencido
function expiraEm(token: string) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return Number(JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, "="))).exp) * 1000 || 0;
  } catch {
    return 0;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSession() {
      try {
        const [storedToken, storedUser] = await Promise.all([getStoredToken(), getStoredUser()]);
        if (storedToken) setToken(storedToken);
        if (storedUser) setUser(storedUser);
      } finally {
        setLoading(false);
      }
    }
    loadSession();
  }, []);

  async function signIn(email: string, senha: string) {
    const response = await loginRequest(email, senha);
    await Promise.all([saveToken(response.token), saveUser(response)]);
    setToken(response.token);
    setUser(response);
    return response;
  }

  async function signOut() {
    await Promise.all([clearStoredToken(), clearStoredUser()]);
    setToken(null);
    setUser(null);
  }

  // Depois de editar o perfil: grava e já mostra o nome/e-mail novos em todas as telas
  async function atualizarUsuario(dados: AuthUser) {
    await saveUser(dados);
    setUser(dados);
  }

  // Token vencido: volta para o login em vez de deixar as telas falhando com "Token inválido ou expirado"
  useEffect(() => {
    if (!token) return;
    const restante = expiraEm(token) - Date.now();
    if (restante <= 0) { signOut(); return; }
    // setTimeout aceita no máximo ~24,8 dias
    const timer = setTimeout(signOut, Math.min(restante, 2 ** 31 - 1));
    return () => clearTimeout(timer);
  }, [token]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, loading, signIn, signOut, atualizarUsuario }),
    [loading, token, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return context;
}
