"use client";

import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { useEffect, useState } from "react";
import SignInRequired from "@/components/auth/SignInRequired";
import { useAuth } from "@/components/providers/AuthProvider";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { useToast } from "@/components/providers/ToastProvider";
import { getNotifications, markNotificationsRead } from "@/services/bookingService";
import { formatDateTime } from "@/utils/format";

export default function NotificationsPage() {
  const { user, ready } = useAuth();
  const hydrated = useBrowserStorage();
  const { showToast } = useToast();
  const [loadState, setLoadState] = useState<
    | { userId: number; items: Awaited<ReturnType<typeof getNotifications>> }
    | { userId: number; error: string }
    | null
  >(null);
  const userId = user?.id;

  useEffect(() => {
    if (!ready || !hydrated || userId === undefined) return;
    const controller = new AbortController();
    getNotifications(userId, controller.signal)
      .then((items) => setLoadState({ userId, items }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLoadState({ userId, error: error instanceof Error ? error.message : "Không thể tải thông báo." });
        }
      });
    return () => controller.abort();
  }, [ready, hydrated, userId]);

  if (!ready || !hydrated) return <p className="p-8 text-center" role="status">Đang tải thông báo...</p>;
  if (!user) return <SignInRequired next="/notifications" />;
  const currentUserId = user.id;
  const state = loadState?.userId === userId ? loadState : null;
  const items = state && "items" in state ? state.items : [];
  const loading = state === null;
  const loadError = state && "error" in state ? state.error : "";

  async function markRead(id?: number) {
    try {
      await markNotificationsRead(currentUserId, id);
      setLoadState({ userId: currentUserId, items: await getNotifications(currentUserId) });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không thể cập nhật thông báo.", "error");
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Bell className="h-6 w-6 text-emerald-600" /> Thông báo
        </h1>
        {items.some((item) => !item.isRead) && <button type="button" onClick={() => markRead()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
          <CheckCheck className="h-4 w-4" /> Đánh dấu đã đọc tất cả
        </button>}
      </div>
      <div className="mt-6 space-y-3">
        {loading && <p role="status" className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Đang tải thông báo...</p>}
        {loadError && <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">Không tải được thông báo. {loadError}</p>}
        {!loading && !loadError && items.length === 0 && <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Bạn chưa có thông báo.</p>}
        {items.map((item) => (
          <article key={item.id} className={`rounded-2xl border p-4 ${item.isRead ? "border-slate-200 bg-white" : "border-emerald-200 bg-emerald-50"}`}>
            <h2 className="text-sm font-semibold">{item.title}</h2>
            <p className="mt-1 text-sm text-slate-700">{item.content}</p>
            <time dateTime={item.createdAt} className="mt-1 block text-xs text-slate-600">{formatDateTime(item.createdAt)}</time>
            <div className="mt-2 flex flex-wrap gap-3 text-sm">
              {item.bookingId && <Link href={`/bookings/${item.bookingId}`} onClick={() => { if (!item.isRead) void markRead(item.id); }}
                className="text-emerald-800 underline">Xem chuyến đi</Link>}
              {!item.isRead && <button type="button" onClick={() => markRead(item.id)} className="text-slate-700 underline">Đánh dấu đã đọc</button>}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
