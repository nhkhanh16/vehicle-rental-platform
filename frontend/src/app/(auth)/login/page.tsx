"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { LogIn } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState("minhkhoa@gmail.com");
  const [password, setPassword] = useState("123456");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const loggedIn = login(email);
      showToast(`Chào mừng ${loggedIn.fullName} quay trở lại!`);
      if (loggedIn.role === "ADMIN" || loggedIn.role === "STAFF") {
        router.push("/admin");
      } else if (loggedIn.role === "HOST") {
        router.push("/host/vehicles");
      } else {
        router.push("/");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại");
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
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Email
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Mật khẩu
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500"
        >
          <LogIn className="h-4 w-4" />
          <span>Đăng nhập</span>
        </button>
      </form>

      <div className="mt-5 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-slate-400">
        <button
          type="button"
          onClick={() => setEmail("minhkhoa@gmail.com")}
          className="hover:text-emerald-600"
        >
          Khách thuê: minhkhoa@gmail.com
        </button>
        <button
          type="button"
          onClick={() => setEmail("hoangnam@gmail.com")}
          className="hover:text-emerald-600"
        >
          Chủ xe: hoangnam@gmail.com
        </button>
        <button
          type="button"
          onClick={() => setEmail("admin@goride.vn")}
          className="hover:text-emerald-600"
        >
          Admin: admin@goride.vn
        </button>
      </div>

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
