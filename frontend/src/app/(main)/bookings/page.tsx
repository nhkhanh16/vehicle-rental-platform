"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Calendar, ChevronRight } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import SignInRequired from "@/components/auth/SignInRequired";
import { getBookingRole, getUserBookings } from "@/services/bookingService";
import type { Booking } from "@/types/rental";
import {
  BOOKING_STATUS_META,
  formatDateTime,
  formatVND,
} from "@/utils/format";

export default function BookingsPage() {
  const { user, ready } = useAuth();
  const hydrated = useBrowserStorage();
  const [tab, setTab] = useState<"ALL" | "RENTER" | "HOST">("ALL");
  const [bookingResult, setBookingResult] = useState<{ key: number; bookings: Booking[]; error?: string }>();

  useEffect(() => {
    if (!ready || !hydrated || !user) return;
    const controller = new AbortController();
    getUserBookings(user, controller.signal)
      .then((bookings) => setBookingResult({ key: user.id, bookings }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setBookingResult({ key: user.id, bookings: [], error: error instanceof Error ? error.message : "Không tải được chuyến đi." });
        }
      });
    return () => controller.abort();
  }, [ready, hydrated, user]);

  const loading = !ready || !hydrated || Boolean(user && bookingResult?.key !== user.id);
  const loadError = user && bookingResult?.key === user.id ? bookingResult.error : "";
  const bookings = user && bookingResult?.key === user.id ? bookingResult.bookings : [];

  if (!ready || !hydrated) return <p className="p-8 text-center" role="status">Đang tải chuyến đi...</p>;
  if (!user) return <SignInRequired next="/bookings" />;
  const tabs = user.role === "HOST" ? (["ALL", "RENTER", "HOST"] as const) : (["ALL"] as const);
  const activeTab = user.role === "HOST" ? tab : "ALL";
  const filtered = bookings.filter((booking) => activeTab === "ALL" || getBookingRole(booking, user) === activeTab);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Chuyến đi của tôi
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Theo dõi đơn đặt xe, hợp đồng điện tử, bàn giao và đánh giá.
          </p>
        </div>

        {tabs.length > 1 && <div className="flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-medium">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={activeTab === t}
              onClick={() => setTab(t)}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                  activeTab === t
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t === "ALL"
                ? "Tất cả"
                : t === "RENTER"
                ? "Tôi đi thuê"
                : "Xe của tôi"}
            </button>
          ))}
        </div>}
      </div>

      <div className="mt-6 space-y-4">
        {loadError ? (
          <p role="alert" className="rounded-2xl border border-rose-200 bg-white p-8 text-center text-sm text-rose-700">Không tải được chuyến đi: {loadError}</p>
        ) : loading ? (
          <p role="status" className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Đang tải chuyến đi...</p>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm text-slate-500">Chưa có chuyến đi nào.</p>
            <Link
              href="/vehicles"
              className="mt-3 inline-block rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white"
            >
              Tìm xe ngay
            </Link>
          </div>
        ) : (
          filtered.map((item) => {
            const statusMeta = item.status === "PENDING_PAYMENT" && item.holdActive === false
              ? { label: "Hết hạn giữ chỗ", className: "bg-slate-100 text-slate-700" }
              : BOOKING_STATUS_META[item.status];
            return (
              <Link
                key={item.id}
                href={`/bookings/${item.id}`}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-md sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-4">
                  {item.vehicleImage && <img
                    src={item.vehicleImage}
                    alt={item.vehicleTitle}
                    className="h-20 w-28 rounded-xl object-cover"
                  />}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        {item.bookingCode}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <h2 className="mt-1 font-bold text-slate-900">
                      {item.vehicleTitle}
                    </h2>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {formatDateTime(item.pickupTime)} →{" "}
                      {formatDateTime(item.returnTime)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Tổng tiền</p>
                    <p className="text-base font-bold text-emerald-600">
                      {formatVND(item.totalAmount)}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-slate-400" />
                </div>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
