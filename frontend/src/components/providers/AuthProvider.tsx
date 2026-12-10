"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  enrollHost,
  getCurrentUser,
  loginAdmin,
  loginUser,
  loginWithGoogle,
  logoutUser,
  registerUser,
  updateProfile,
  type HostEnrollmentInput,
  type ProfileInput,
  type RegisterInput,
} from "@/services/authService";
import type { User } from "@/types/rental";
import { DEMO_MODE } from "@/services/demoMode";
import { currentDemoUser } from "@/services/demoAccounts";

interface AuthContextValue {
  user: User | null;
  ready: boolean;
  login: (phone: string, password: string) => Promise<User>;
  adminLogin: (phone: string, password: string) => Promise<User>;
  loginGoogle: (idToken: string) => Promise<User>;
  register: (payload: RegisterInput) => Promise<User>;
  saveProfile: (payload: ProfileInput) => Promise<User>;
  becomeHost: (payload: HostEnrollmentInput) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const pendingRestore = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    pendingRestore.current = controller;
    getCurrentUser(controller.signal)
      .then((currentUser) => {
        if (!controller.signal.aborted) setUser(currentUser);
      })
      .catch(() => {
        if (!controller.signal.aborted) setUser(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setReady(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!DEMO_MODE) return;
    function onStorage() {
      const account = currentDemoUser();
      setUser((previous) => previous?.id === account?.id ? previous : account);
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

    const login = useCallback(async (phone: string, password: string) => {
      const loggedIn = await loginUser(phone, password);
      pendingRestore.current?.abort();
      setUser(loggedIn);
      setReady(true);
      return loggedIn;
    }, []);

    const adminLoginHandler = useCallback(async (phone: string, password: string) => {
      const loggedIn = await loginAdmin(phone, password);
      pendingRestore.current?.abort();
      setUser(loggedIn);
      setReady(true);
      return loggedIn;
    }, []);

    const loginGoogleHandler = useCallback(async (idToken: string) => {
      const loggedIn = await loginWithGoogle(idToken);
      pendingRestore.current?.abort();
      setUser(loggedIn);
      setReady(true);
      return loggedIn;
    }, []);

    const logout = useCallback(async () => {
      await logoutUser();
      pendingRestore.current?.abort();
      setUser(null);
      setReady(true);
    }, []);

    const saveProfile = useCallback(async (payload: ProfileInput) => {
      const updated = await updateProfile(payload);
      setUser((current) => current?.id === updated.id ? updated : current);
      return updated;
    }, []);

    const becomeHost = useCallback(async (payload: HostEnrollmentInput) => {
      const updated = await enrollHost(payload);
      setUser((current) => current?.id === updated.id ? updated : current);
      return updated;
    }, []);

    return (
        <AuthContext.Provider
          value={{
            user,
            ready,
            login,
            adminLogin: adminLoginHandler,
            loginGoogle: loginGoogleHandler,
            register: registerUser,
            saveProfile,
            becomeHost,
            logout,
          }}
        >
          {children}
        </AuthContext.Provider>
        );
}

        export function useAuth() {
  const ctx = useContext(AuthContext);
        if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
        return ctx;
}
