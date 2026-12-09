"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { DEMO_MODE } from "@/services/demoMode";
import { DEMO_PASSWORD } from "@/services/demoAccounts";
import { SEED_USERS } from "@/data/seed";

const INTERNAL_DEMO_ACCOUNTS = SEED_USERS.filter(
  (account) => account.role === "ADMIN" || account.role === "STAFF"
);

export default function AdminLoginPage() {
  const router = useRouter();
  const { user, ready, adminLogin } = useAuth();
  const { showToast } = useToast();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isInternalSession =
    ready &&
    user &&
    user.status === "ACTIVE" &&
    (user.role === "ADMIN" || user.role === "STAFF");

  useEffect(() => {
    if (!isInternalSession) return;
    const next = new URLSearchParams(window.location.search).get("next");
    if (next && /^\/admin(?:\/[a-z-]+)?(?:\?|$)/.test(next)) {
      router.replace(next);
    } else {
      router.replace("/admin");
    }
  }, [isInternalSession, router]);

  async function signIn(loginPhone: string, loginPassword: string) {
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const loggedIn = await adminLogin(loginPhone.trim(), loginPassword);
      showToast(`Chào mừng ${loggedIn.fullName} đến trang quản lý!`);
      const next = new URLSearchParams(window.location.search).get("next");
      if (next && /^\/admin(?:\/[a-z-]+)?(?:\?|$)/.test(next)) {
        router.replace(next);
      } else {
        router.replace("/admin");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập quản trị thất bại");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f1f8f4]">
      <header className="px-6 py-4">
        <Link
          href="/"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg text-xl font-bold tracking-tight text-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
        >
          GoRide <span className="text-sm font-medium text-emerald-800">Admin</span>
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-md rounded-2xl border border-emerald-200/80 bg-white p-7 shadow-lg shadow-emerald-950/5">
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              Đăng nhập quản trị
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Cổng nội bộ dành cho Quản trị viên và Nhân viên GoRide
            </p>
          </div>

          {ready && user && !isInternalSession && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Bạn đang đăng nhập bằng tài khoản khách hàng ({user.fullName}). Vui lòng sử dụng tài khoản Quản trị viên hoặc Nhân viên để tiếp tục.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          <form
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              void signIn(phone, password);
            }}
            className="mt-6 space-y-4"
          >
            <div>
              <label
                htmlFor="admin-login-phone"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Số điện thoại
              </label>
              <input
                id="admin-login-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="username"
                required
                maxLength={10}
                placeholder="0900000001"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
              />
            </div>

            <div>
              <label
                htmlFor="admin-login-password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Mật khẩu
              </label>
              <input
                id="admin-login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              <span>{submitting ? "Đang xác thực..." : "Đăng nhập hệ thống"}</span>
            </button>
          </form>

          {DEMO_MODE && (
            <div className="mt-5 border-t border-slate-200 pt-4">
              <p className="mb-2 text-sm font-medium text-slate-700">
                Tài khoản nội bộ mẫu
              </p>
              <div className="grid grid-cols-2 gap-2">
                {INTERNAL_DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.id}
                    type="button"
                    disabled={submitting || !account.phone}
                    onClick={() =>
                      account.phone && signIn(account.phone, DEMO_PASSWORD)
                    }
                    className="rounded-lg border border-slate-300 px-2 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
                  >
                    {account.role === "ADMIN" ? "Quản trị viên" : "Nhân viên"}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="mt-6 text-center text-xs text-slate-500">
            Tài khoản nội bộ được cấp bởi quản trị viên hệ thống.
          </p>
        </div>
      </main>
    </div>
  );
}
