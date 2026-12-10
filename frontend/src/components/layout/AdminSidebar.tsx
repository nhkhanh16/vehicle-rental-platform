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
  { href: "/admin/kyc", label: "Giấy tờ cá nhân", icon: FileCheck2 },
  { href: "/admin/promotions", label: "Khuyến mãi", icon: Tag, adminOnly: true },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const visibleItems = menuItems.filter((item) => !item.adminOnly || user?.role === "ADMIN");

  return (
    <aside className="flex w-full min-w-0 flex-col border-b border-emerald-200/70 bg-[#f9fdfb] md:w-60 md:shrink-0 md:border-r md:border-b-0">
      <div className="border-b border-emerald-200/70 bg-linear-to-r from-emerald-100/80 to-emerald-50 px-5 py-4">
        <p className="text-lg font-bold tracking-tight text-emerald-950">GoRide <span className="text-sm font-medium text-emerald-800">Admin</span></p>
      </div>

      <nav aria-label="Điều hướng quản trị" className="flex flex-1 flex-row gap-1 overflow-x-auto p-3 md:flex-col">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                isActive
                  ? "bg-emerald-700 text-white"
                  : "text-slate-700 hover:bg-emerald-100/70 hover:text-emerald-950"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-emerald-200/70 p-3">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-emerald-100/70 hover:text-emerald-950 focus-visible:outline-2 focus-visible:outline-emerald-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Về trang chủ</span>
        </Link>
        <LogoutButton
          showLabel
          redirectTo="/admin/login"
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-emerald-100/70 hover:text-emerald-950 focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:opacity-60"
        />
      </div>
    </aside>
  );
}
