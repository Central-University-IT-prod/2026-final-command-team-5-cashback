import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { User, AuthTokens } from "@/api/types";
import { authLogin, authRegister } from "@/api/authApi";
import { clearCashbackNameCache } from "@/lib/cashbackNameCache";

type Role = "client" | "admin" | null;

interface AuthState {
  user: User | null;
  tokens: AuthTokens | null;
  role: Role;
  clientId: number | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<Role>;
  register: (email: string, password: string, name?: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

type StoredAuthState = {
  user: User | null;
  tokens: AuthTokens | null;
  role: Role;
  clientId: number | null;
};

function loadStorage<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function loadInitialAuthState(): StoredAuthState {
  const savedRole = localStorage.getItem("t-auth-role");
  const rawClientId = localStorage.getItem("t-auth-client-id");
  const parsedClientId = rawClientId ? parseInt(rawClientId, 10) : null;

  return {
    user: loadStorage<User>("t-auth-user"),
    tokens: loadStorage<AuthTokens>("t-auth-tokens"),
    role: savedRole === "client" || savedRole === "admin" ? savedRole : null,
    clientId: Number.isNaN(parsedClientId) ? null : parsedClientId,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authState, setAuthState] = useState<StoredAuthState>(loadInitialAuthState);

  useEffect(() => {
    if (authState.user) {
      localStorage.setItem("t-auth-user", JSON.stringify(authState.user));
    } else {
      localStorage.removeItem("t-auth-user");
    }

    if (authState.tokens) {
      localStorage.setItem("t-auth-tokens", JSON.stringify(authState.tokens));
    } else {
      localStorage.removeItem("t-auth-tokens");
    }

    if (authState.role) {
      localStorage.setItem("t-auth-role", authState.role);
    } else {
      localStorage.removeItem("t-auth-role");
    }

    if (authState.clientId !== null) {
      localStorage.setItem("t-auth-client-id", String(authState.clientId));
    } else {
      localStorage.removeItem("t-auth-client-id");
    }
  }, [authState]);

  const login = useCallback(async (email: string, password: string): Promise<Role> => {
    const result = await authLogin(email, password);
    clearCashbackNameCache();
    setAuthState({
      user: result.user,
      tokens: result.tokens,
      role: result.role,
      clientId: null,
    });
    return result.role;
  }, []);

  const register = useCallback(async (email: string, password: string, name?: string): Promise<void> => {
    const result = await authRegister(email, password, name);
    clearCashbackNameCache();
    setAuthState({
      user: result.user,
      tokens: result.tokens,
      role: result.role,
      clientId: null,
    });
  }, []);

  const logout = useCallback(() => {
    clearCashbackNameCache();
    setAuthState({
      user: null,
      tokens: null,
      role: null,
      clientId: null,
    });
  }, []);

  const value = useMemo(
    () => ({
      ...authState,
      isAuthenticated: authState.role !== null,
      login,
      register,
      logout,
    }),
    [authState, login, logout, register],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
