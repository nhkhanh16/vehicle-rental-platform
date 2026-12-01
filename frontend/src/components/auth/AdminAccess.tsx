"use client";

import Link from "next/link";
import { useAuth } from "@/components/providers/AuthProvider";

export default function AdminAccess({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();

  if (!ready) return <p className="p-8 text-center text-sm" role="status">Đang kiểm tra tài khoản...</p>;
  if (!user) {
    return (
      <p className="p-8 text-center text-sm">
        Vui lòng <Link className="font-medium underline" href="/login">đăng nhập</Link> để vào khu quản trị.
      </p>
    );
  }
  if (user.role !== "ADMIN" && user.role !== "STAFF") {
    return (
      <p className="p-8 text-center text-sm">
        Tài khoản của bạn không có quyền quản trị.{" "}
        <Link className="font-medium underline" href="/">Về trang chủ</Link>
      </p>
    );
  }
  return children;
}
