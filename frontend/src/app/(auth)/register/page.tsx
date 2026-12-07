"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { UserPlus } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";

export default function RegisterPage() {
  const router = useRouter();
  const { login, register } = useAuth();
  const { showToast } = useToast();
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"RENTER" | "HOST">("RENTER");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const normalizedPhone = phone.trim();
    const normalizedName = fullName.trim();

    if (!/^0\d{9}$/.test(normalizedPhone)) {
      setError("Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0.");
      return;
    }
    if (!normalizedName) {
      setError("Vui lòng nhập họ và tên.");
      return;
    }
    if (password.length < 8) {
      setError("Mật khẩu phải có ít nhất 8 ký tự.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Mật khẩu nhập lại không khớp.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await register({
        phone: normalizedPhone,
        fullName: normalizedName,
        password,
        confirmPassword,
        role,
      });
      try {
        await login(normalizedPhone, password);
        showToast("Đăng ký tài khoản thành công!");
        router.replace(role === "HOST" ? "/host/vehicles" : "/");
      } catch {
        showToast("Tài khoản đã được tạo. Vui lòng đăng nhập.");
        router.replace("/login");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng ký thất bại");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-slate-900">Tạo tài khoản</h1>
        <p className="mt-1 text-sm text-slate-500">
          Đăng ký tài khoản GoRide để bắt đầu thuê xe
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <label className="block text-sm font-medium text-slate-700">
          Lo?i t?i kho?n
          <select value={role} onChange={(event) => setRole(event.target.value as "RENTER" | "HOST")}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5">
            <option value="RENTER">Kh?ch thu? xe</option>
            <option value="HOST">Ch? xe (c? th? cho thu? v? thu? xe)</option>
          </select>
        </label>
        <div>
          <label
            htmlFor="register-phone"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Số điện thoại *
          </label>
          <input
            id="register-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            pattern="0[0-9]{9}"
            maxLength={10}
            required
            placeholder="0901234567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="register-name"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Họ và tên *
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            required
            maxLength={120}
            placeholder="Nguyễn Văn A"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Mật khẩu *
          </label>
          <input
            id="register-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
            placeholder="Ít nhất 8 ký tự"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="register-confirm-password"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Nhập lại mật khẩu *
          </label>
          <input
            id="register-confirm-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
            placeholder="Nhập lại mật khẩu"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
        >
          <UserPlus className="h-4 w-4" />
          <span>{submitting ? "Đang đăng ký..." : "Đăng ký"}</span>
        </button>
        <p className="text-center text-xs text-slate-600">
          <Link href="/terms" target="_blank" rel="noopener noreferrer" className="font-medium text-emerald-800 underline underline-offset-2">
            Điều khoản dịch vụ
          </Link>
        </p>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Đã có tài khoản?{" "}
        <Link
          href="/login"
          className="font-semibold text-emerald-600 hover:underline"
        >
          Đăng nhập
        </Link>
      </p>
    </div>
  );
}
