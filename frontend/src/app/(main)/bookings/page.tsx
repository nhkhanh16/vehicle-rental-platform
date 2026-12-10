"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Calendar, ChevronRight } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import SignInRequired from "@/components/auth/SignInRequired";
import { canRentVehicles, getUserBookings } from "@/services/bookingService";
import type { Booking } from "@/types/rental";
import {
  BOOKING_STATUS_META,
  formatDateTime,
  formatVND,
} from "@/utils/format";

export default function BookingsPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center" role="status">Đang tải đơn đặt xe...</p>}>
      <BookingList />
    </Suspense>
  );
}

function BookingList() {
  const { user, ready } = useAuth();
  const hydrated = useBrowserStorage();
  const view = useSearchParams().get("view");
  const isHost = user?.role === "HOST";
  const showingHostOrders = isHost && view === "host";
  const bookingRole = showingHostOrders ? "HOST" : "RENTER";
  const requestKey = `${user?.id ?? ""}:${bookingRole}`;
  const [bookingResult, setBookingResult] = useState<{ key: string; bookings: Booking[]; error?: string }>();

  useEffect(() => {
    if (!ready || !hydrated || !user || !canRentVehicles(user.role)) return;
    const controller = new AbortController();
    getUserBookings(user, bookingRole, controller.signal)
      .then((bookings) => {
        if (!controller.signal.aborted) setBookingResult({ key: requestKey, bookings });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setBookingResult({ key: requestKey, bookings: [], error: error instanceof Error ? error.message : "Vui lòng thử lại." });
        }
      });
    return () => controller.abort();
  }, [ready, hydrated, user, bookingRole, requestKey]);

  const currentResult = bookingResult?.key === requestKey ? bookingResult : null;
  const loadError = currentResult?.error;
  const bookings = currentResult?.bookings ?? [];

  if (!ready || !hydrated) return <p className="p-8 text-center" role="status">Đang tải chuyến đi...</p>;
  if (!user) return <SignInRequired next={view === "host" ? "/bookings?view=host" : "/bookings"} />;
  if (!canRentVehicles(user.role)) {
    return <p className="p-8 text-center text-sm text-slate-600">Mục này dành cho khách thuê và chủ xe.</p>;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {showingHostOrders ? "Đơn khách thuê xe của tôi" : "Chuyến đi của tôi"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {showingHostOrders
              ? "Theo dõi các đơn của khách thuê xe bạn đăng."
              : "Theo dõi các chuyến bạn đặt, hợp đồng và bàn giao xe."}
          </p>
        </div>

      </div>

      {isHost && (
        <nav aria-label="Danh sách đơn đặt xe" className="mt-4 flex flex-wrap gap-2">
          {[
            { href: "/bookings", label: "Chuyến đi của tôi", active: !showingHostOrders },
            { href: "/bookings?view=host", label: "Đơn khách thuê", active: showingHostOrders },
          ].map(({ href, label, active }) => (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`rounded-xl px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                active ? "bg-emerald-700 text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {label}
            </Link>
          ))}
        </nav>
      )}
      <div className="mt-6 space-y-4">
        {loadError ? (
          <p role="alert" className="rounded-2xl border border-rose-200 bg-white p-8 text-center text-sm text-rose-700">Không tải được đơn đặt xe. {loadError}</p>
        ) : !currentResult ? (
          <p role="status" className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Đang tải đơn đặt xe...</p>
        ) : bookings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm text-slate-500">{showingHostOrders ? "Xe của bạn chưa có đơn thuê." : "Chưa có chuyến đi nào."}</p>
            <Link
              href={showingHostOrders ? "/host/vehicles" : "/vehicles"}
              className="mt-3 inline-block rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white"
            >
              {showingHostOrders ? "Quản lý xe" : "Tìm xe ngay"}
            </Link>
          </div>
        ) : (
          bookings.map((item) => {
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
