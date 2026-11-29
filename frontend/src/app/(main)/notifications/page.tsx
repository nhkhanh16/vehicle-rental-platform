"use client";

import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/services/bookingService";
import { NotificationItem } from "@/types/rental";
import { formatDateTime } from "@/utils/format";

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);

  useEffect(() => {
    setItems(getNotifications());
  }, []);

  function handleMarkRead(id: number) {
    setItems(markNotificationRead(id));
  }

  function handleMarkAll() {
    setItems(markAllNotificationsRead());
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Bell className="h-6 w-6 text-emerald-600" />
          <span>Thông báo</span>
        </h1>
        <button
          type="button"
          onClick={handleMarkAll}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <CheckCheck className="h-4 w-4" />
          <span>Đánh dấu đã đọc tất cả</span>
        </button>
      </div>

      <div className="mt-6 space-y-3">
        {items.map((n) => (
          <div
            key={n.id}
            onClick={() => handleMarkRead(n.id)}
            className={`cursor-pointer rounded-2xl border p-4 transition-colors ${
              n.isRead
                ? "border-slate-200 bg-white"
                : "border-emerald-200 bg-emerald-50/70"
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                {n.title}
              </h2>
              {!n.isRead && (
                <span className="h-2 w-2 rounded-full bg-emerald-600" />
              )}
            </div>
            <p className="mt-1 text-sm text-slate-600">{n.content}</p>
            <p className="mt-1.5 text-[11px] text-slate-400">
              {formatDateTime(n.createdAt)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
