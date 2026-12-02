"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import SignInRequired from "./SignInRequired";

export default function AdminAccess({ children, adminOnly = false }: { children: React.ReactNode; adminOnly?: boolean }) {
  const pathname = usePathname();
  const { user, ready } = useAuth();

  if (!ready) return <p className="p-8 text-center text-sm" role="status">Đang kiểm tra tài khoản...</p>;
  if (!user) {
    return <SignInRequired next={pathname || "/admin"} loginPath="/admin/login" />;
  }
  if (user.status !== "ACTIVE" || (user.role !== "ADMIN" && user.role !== "STAFF")) {
    return (
      <p className="p-8 text-center text-sm">
        Tài khoản của bạn không có quyền quản trị.{" "}
        <Link className="font-medium underline" href="/">Về trang chủ</Link>
      </p>
    );
  }
  if (adminOnly && user.role !== "ADMIN") {
    return <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
      Chỉ quản trị viên được truy cập mục này.{" "}<Link href="/admin" className="font-medium underline">Về tổng quan</Link>
    </p>;
  }
  return children;
}
