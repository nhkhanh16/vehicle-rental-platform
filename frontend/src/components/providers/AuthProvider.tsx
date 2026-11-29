"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  getCurrentUser,
  loginWithEmail,
  logoutUser,
  registerUser,
} from "@/services/authService";
import { User, UserRole } from "@/types/rental";

interface AuthContextValue {
  user: User | null;
  ready: boolean;
  login: (email: string) => User;
  register: (payload: {
    fullName: string;
    email: string;
    phone: string;
    role: UserRole;
  }) => User;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setUser(getCurrentUser());
    setReady(true);
  }, []);

  const login = useCallback((email: string) => {
    const loggedIn = loginWithEmail(email);
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const register = useCallback(
    (payload: {
      fullName: string;
      email: string;
      phone: string;
      role: UserRole;
    }) => {
      const created = registerUser(payload);
      setUser(created);
      return created;
    },
    []
  );

  const logout = useCallback(() => {
    logoutUser();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, ready, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
