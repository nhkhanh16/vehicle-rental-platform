"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import LogoutButton from "@/components/auth/LogoutButton";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  ArrowLeft,
  Car,
  CarFront,
  FileCheck2,
  LayoutDashboard,
  Sparkles,
  Tag,
  Users,
} from "lucide-react";

const menuItems = [
  { href: "/admin", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/admin/payments", label: "Dòng tiền & Chi trả", icon: FileCheck2, adminOnly: true },
  { href: "/admin/users", label: "Tài khoản", icon: Users, adminOnly: true },
  { href: "/admin/car-models", label: "Dòng xe", icon: Car, adminOnly: true },
  { href: "/admin/features", label: "Tiện nghi", icon: Sparkles, adminOnly: true },
  { href: "/admin/vehicles", label: "Duyệt xe", icon: CarFront },
  { href: "/admin/kyc", label: "Duyệt KYC", icon: FileCheck2 },
  { href: "/admin/promotions", label: "Khuyến mãi", icon: Tag, adminOnly: true },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const visibleItems = menuItems.filter((item) => !item.adminOnly || user?.role === "ADMIN");

  return (
    <aside className="flex w-full flex-col border-b border-zinc-200 bg-white md:w-60 md:shrink-0 md:border-r md:border-b-0">
      <div className="border-b border-zinc-200 px-5 py-4">
        <p className="text-sm font-semibold text-zinc-900">Quản trị hệ thống</p>
        <p className="mt-0.5 text-xs text-zinc-500">Vehicle Rental</p>
      </div>

      <nav className="flex flex-1 flex-row gap-1 overflow-x-auto p-3 md:flex-col">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-zinc-200 p-3">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Về trang chủ</span>
        </Link>
        <LogoutButton
          showLabel
          redirectTo="/admin/login"
          className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-60"
        />
      </div>
    </aside>
  );
}
