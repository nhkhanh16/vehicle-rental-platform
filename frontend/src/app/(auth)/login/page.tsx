"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { LogIn } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { DEMO_MODE } from "@/services/demoMode";
import { DEMO_PASSWORD } from "@/services/demoAccounts";
import { SEED_USERS } from "@/data/seed";
import type { UserRole } from "@/types/rental";

const DEMO_ROLES: Record<UserRole, string> = {
  RENTER: "Khách thuê", HOST: "Chủ xe", STAFF: "Nhân viên", ADMIN: "Quản trị viên",
};

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function signIn(loginEmail: string, loginPassword: string) {
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const loggedIn = await login(loginEmail, loginPassword);
      showToast(`Chào mừng ${loggedIn.fullName} quay trở lại!`);
      const next = new URLSearchParams(window.location.search).get("next");
      if (next && /^\/(?:bookings(?:\/\d+|\/checkout)?|profile|notifications|host\/vehicles|admin(?:\/[a-z-]+)?)(?:\?|$)/.test(next)) {
        router.replace(next);
      } else if (loggedIn.role === "ADMIN" || loggedIn.role === "STAFF") {
        router.replace("/admin");
      } else if (loggedIn.role === "HOST") {
        router.replace("/host/vehicles");
      } else {
        router.replace("/");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-slate-900">Đăng nhập</h1>
        <p className="mt-1 text-sm text-slate-500">
          Nhập thông tin tài khoản GoRide của bạn
        </p>
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={(event: FormEvent) => { event.preventDefault(); void signIn(email, password); }} className="mt-6 space-y-4">
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-slate-700">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-slate-700">
            Mật khẩu
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
        >
          <LogIn className="h-4 w-4" />
          <span>{submitting ? "Đang đăng nhập..." : "Đăng nhập"}</span>
        </button>
      </form>

      {DEMO_MODE && (
        <div className="mt-5 border-t border-slate-200 pt-4">
          <p className="mb-2 text-sm font-medium text-slate-700">Đăng nhập bằng tài khoản mẫu</p>
          <div className="grid grid-cols-2 gap-2">
            {SEED_USERS.map((account) => (
              <button key={account.id} type="button" disabled={submitting}
                onClick={() => signIn(account.email, DEMO_PASSWORD)}
                className="rounded-lg border border-slate-300 px-2 py-2 text-sm hover:bg-slate-50 disabled:opacity-50">
                {DEMO_ROLES[account.role]}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-slate-600">
        Chưa có tài khoản?{" "}
        <Link
          href="/register"
          className="font-semibold text-emerald-600 hover:underline"
        >
          Đăng ký ngay
        </Link>
      </p>
    </div>
  );
}
