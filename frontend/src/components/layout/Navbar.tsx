"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, LogOut, User } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { useToast } from "@/components/providers/ToastProvider";
import { getNotifications } from "@/services/bookingService";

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
      .then((items) => setNotificationState({
        userId,
        unreadCount: items.filter((item) => !item.isRead).length,
      }))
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

  const linkClass = (href: string) =>
    `rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${pathname === href || (href !== "/" && pathname.startsWith(href))
      ? "bg-zinc-900 text-white"
      : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
    }`;

  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link
          href="/"
          className="text-base font-semibold tracking-tight text-zinc-900"
        >
          GoRide
        </Link>

        <nav aria-label="Điều hướng chính" className="order-last flex w-full flex-wrap items-center gap-1 sm:order-none sm:w-auto">
          <Link href="/vehicles" className={linkClass("/vehicles")}>
            Tìm xe
          </Link>
          {(user?.role === "RENTER" || user?.role === "HOST") && <Link href="/bookings" className={linkClass("/bookings")}>
            Chuyến đi
          </Link>}
          {user?.role === "HOST" && <Link href="/host/vehicles" className={linkClass("/host/vehicles")}>
            Chủ xe
          </Link>}
          {user?.role === "HOST" && <Link href="/host/earnings" className={linkClass("/host/earnings")}>
            Doanh thu
          </Link>}
          {(user?.role === "ADMIN" || user?.role === "STAFF") && <Link href="/admin" className={linkClass("/admin")}>
            Quản trị
          </Link>}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {user && <Link
            href="/notifications"
            aria-label={notificationError ? "Không thể tải thông báo" :
              unreadCount ? `Thông báo (${unreadCount} chưa đọc)` : "Thông báo"}
            title={notificationError ? "Không thể tải thông báo" : undefined}
            className="relative rounded-md p-1.5 text-zinc-600 hover:bg-zinc-100"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-red-500" />
            )}
          </Link>}

          {user ? (
            <div className="flex items-center gap-1.5">
              <Link
                href="/profile"
                aria-label="Hồ sơ của tôi"
                className="flex items-center gap-1.5 rounded-md border border-zinc-200 px-2.5 py-1 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <User className="h-3.5 w-3.5 text-zinc-500" />
                <span className="hidden max-w-[110px] truncate sm:inline">
                  {user.fullName}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-800"
            >
              Đăng nhập
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
