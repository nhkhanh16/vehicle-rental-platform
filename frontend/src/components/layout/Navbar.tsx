"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, BookOpen, CarFront, LogOut, MapPin, Search, User } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { useToast } from "@/components/providers/ToastProvider";
import { getNotifications } from "@/services/bookingService";

const PUBLIC_LINKS = [
  { href: "/vehicles", label: "Tìm xe", icon: Search },
  { href: "/#khu-vuc", label: "Khu vực", icon: MapPin },
  { href: "/#huong-dan", label: "Hướng dẫn thuê", icon: BookOpen },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const hydrated = useBrowserStorage();
  const [notificationState, setNotificationState] = useState<
    | { userId: number; unreadCount: number }
    | { userId: number; error: true }
    | null
  >(null);
  const userId = user?.id;

  useEffect(() => {
    if (!hydrated || userId === undefined) return;
    const controller = new AbortController();
    getNotifications(userId, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setNotificationState({ userId, unreadCount: items.filter((item) => !item.isRead).length });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setNotificationState({ userId, error: true });
          showToast(error instanceof Error ? error.message : "Không thể tải thông báo.", "error");
        }
      });
    return () => controller.abort();
  }, [hydrated, pathname, userId, showToast]);

  const currentNotificationState = notificationState?.userId === userId ? notificationState : null;
  const unreadCount = currentNotificationState && "unreadCount" in currentNotificationState
    ? currentNotificationState.unreadCount : 0;
  const notificationError = currentNotificationState !== null && "error" in currentNotificationState;

  async function handleLogout() {
    try {
      await logout();
      router.replace("/");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không thể đăng xuất.", "error");
    }
  }

  const accountLinks = [];
  if (user?.role === "RENTER" || user?.role === "HOST") {
    accountLinks.push({ href: "/bookings", label: "Chuyến đi" });
  }
  if (user?.role === "HOST") {
    accountLinks.push({ href: "/host/vehicles", label: "Chủ xe" }, { href: "/host/earnings", label: "Doanh thu" });
  }
  if (user?.role === "ADMIN" || user?.role === "STAFF") {
    accountLinks.push({ href: "/admin", label: "Quản trị" });
  }
  const links = [...PUBLIC_LINKS, ...accountLinks];

  return (
    <header className="border-t-[3px] border-b border-t-emerald-500 border-b-emerald-100 bg-linear-to-r from-[#e1f7ee] via-white to-[#edf9f3] text-emerald-950 shadow-sm shadow-emerald-950/5">
      <div className="mx-auto grid max-w-6xl grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-4 py-3 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-x-4">
        <Link
          href="/"
          className="flex w-fit items-center gap-2 rounded-lg text-lg font-bold tracking-tight text-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
        >
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-700 text-white shadow-sm shadow-emerald-900/20">
            <CarFront className="h-5 w-5" aria-hidden="true" />
          </span>
          GoRide
        </Link>

        <nav aria-label="Điều hướng chính" className="col-span-2 row-start-2 flex flex-wrap items-center gap-x-1 gap-y-1 border-t border-emerald-100 pt-2 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:justify-center lg:border-0 lg:pt-0">
          {links.map((link) => {
            const { href, label } = link;
            const Icon = "icon" in link ? link.icon : null;
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-700 sm:px-3 sm:text-sm lg:px-2.5 ${active
                  ? "bg-emerald-200/70 text-emerald-950"
                  : "text-emerald-900 hover:bg-emerald-100 hover:text-emerald-950"
                }`}
              >
                {Icon && <Icon className="h-3.5 w-3.5 text-emerald-700 sm:h-4 sm:w-4" aria-hidden="true" />}
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="col-start-2 row-start-1 flex items-center justify-end gap-2 lg:col-start-3">
          {user && <Link
            href="/notifications"
            aria-label={notificationError ? "Không thể tải thông báo" :
              unreadCount ? `Thông báo (${unreadCount} chưa đọc)` : "Thông báo"}
            title={notificationError ? "Không thể tải thông báo" : undefined}
            className="relative grid h-9 w-9 place-items-center rounded-lg text-emerald-800 hover:bg-emerald-100"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />
            )}
          </Link>}

          {user ? (
            <div className="flex items-center gap-1.5">
              <Link
                href="/profile"
                aria-label="Hồ sơ của tôi"
                className="flex h-9 items-center gap-2 rounded-lg border border-emerald-200 bg-white/80 px-2.5 text-sm font-medium text-emerald-900 hover:bg-emerald-100"
              >
                <User className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span className="hidden max-w-[110px] truncate sm:inline lg:hidden xl:inline">
                  {user.fullName}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Đăng xuất"
                title="Đăng xuất"
                className="grid h-9 w-9 place-items-center rounded-lg text-emerald-800 hover:bg-emerald-100"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <>
              <Link href="/register" className="inline-flex h-9 items-center whitespace-nowrap rounded-lg px-2 text-sm font-medium text-emerald-900 hover:bg-emerald-100 sm:px-3">
                Đăng ký
              </Link>
              <Link href="/login" className="inline-flex h-9 items-center whitespace-nowrap rounded-lg bg-emerald-700 px-3 text-sm font-semibold text-white shadow-sm shadow-emerald-800/20 hover:bg-emerald-800 sm:px-4">
                Đăng nhập
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
