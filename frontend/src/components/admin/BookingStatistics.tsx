"use client";

import { BarChart3, CalendarRange } from "lucide-react";
import { useEffect, useState } from "react";
import { getAdminBookingStatistics, type BookingStatistics as Statistics } from "@/services/bookingService";
import type { BookingStatus } from "@/types/rental";
import { BOOKING_STATUS_META } from "@/utils/format";
import { DAY_MS } from "@/utils/rentalTime";

const STATUS_COLORS: Record<BookingStatus, string> = {
  PENDING_PAYMENT: "bg-amber-500",
  CONFIRMED: "bg-sky-600",
  IN_PROGRESS: "bg-emerald-500",
  COMPLETED: "bg-emerald-800",
  CANCELLED: "bg-rose-500",
};
const STATUSES = Object.keys(STATUS_COLORS) as BookingStatus[];
const integer = new Intl.NumberFormat("vi-VN");

function shortDate(date: string) {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

export default function BookingStatistics() {
  const [result, setResult] = useState<{ data?: Statistics; error?: string }>();
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getAdminBookingStatistics(controller.signal).then((data) => {
      if (!controller.signal.aborted) setResult({ data });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setResult({ error: error instanceof Error ? error.message : "Không tải được thống kê đơn thuê." });
      }
    });
    return () => controller.abort();
  }, [revision]);

  return (
    <section aria-labelledby="booking-statistics-title" className="space-y-4 rounded-2xl border border-emerald-200/80 bg-white/70 p-4 sm:p-5">
      <div>
        <h2 id="booking-statistics-title" className="text-lg font-bold tracking-tight text-slate-900">Thống kê đơn thuê</h2>
        <p className="mt-1 text-sm text-slate-600">Tính theo ngày tạo đơn, múi giờ Việt Nam.</p>
      </div>
      {result?.data ? <BookingCharts data={result.data} /> : result?.error ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <p>{result.error}</p>
          <button type="button" className="mt-2 rounded font-semibold underline focus-visible:outline-2"
            onClick={() => {
              setResult(undefined);
              setRevision((current) => current + 1);
            }}>Thử lại</button>
        </div>
      ) : (
        <p role="status" className="rounded-xl bg-white p-4 text-sm text-slate-600">Đang tải thống kê đơn thuê…</p>
      )}
    </section>
  );
}

function BookingCharts({ data }: { data: Statistics }) {
  const [period, setPeriod] = useState<7 | 30>(7);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const end = Date.parse(`${data.throughDate}T00:00:00Z`);
  const days = Array.from({ length: period }, (_, index) => ({
    date: new Date(end - (period - 1 - index) * DAY_MS).toISOString().slice(0, 10),
    total: 0,
  }));
  const byDate = new Map(days.map((day) => [day.date, day]));
  const byStatus = new Map<BookingStatus, number>();
  let total = 0;
  for (const entry of data.counts) {
    const day = byDate.get(entry.date);
    if (!day) continue;
    day.total += entry.total;
    total += entry.total;
    byStatus.set(entry.status, (byStatus.get(entry.status) ?? 0) + entry.total);
  }
  const max = Math.max(1, ...days.map((day) => day.total));
  const selected = (selectedDate && byDate.get(selectedDate)) || days.at(-1)!;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <CalendarRange className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          {shortDate(days[0].date)} đến {shortDate(data.throughDate)} · <strong className="text-slate-900">{integer.format(total)} đơn</strong>
        </p>
        <div role="group" aria-label="Khoảng thời gian" className="inline-flex rounded-xl border border-emerald-200 bg-emerald-50 p-1">
          {([7, 30] as const).map((option) => (
            <button key={option} type="button" aria-pressed={period === option} onClick={() => {
              setPeriod(option);
              setSelectedDate(null);
            }} className={`rounded-lg px-3 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${period === option ? "bg-emerald-700 text-white" : "text-emerald-900 hover:bg-emerald-100"}`}>
              {option} ngày
            </button>
          ))}
        </div>
      </div>

      {total === 0 && <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Chưa có đơn thuê trong khoảng thời gian này.</p>}
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="min-w-0 rounded-2xl border border-emerald-100 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <BarChart3 className="h-4 w-4 text-emerald-700" aria-hidden="true" /> Đơn thuê theo ngày
            </h3>
            <p className="text-xs font-medium text-emerald-800" role="status">
              {shortDate(selected.date)} · {integer.format(selected.total)} đơn
            </p>
          </div>
          <div className="mt-4 overflow-x-auto pb-1">
            <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${period}, minmax(0, 1fr))`, minWidth: period === 30 ? "34rem" : undefined }}>
              {days.map(({ date, total: count }, index) => (
                <button key={date} type="button" aria-pressed={date === selected.date}
                  aria-label={`Ngày ${shortDate(date)}, ${integer.format(count)} đơn thuê`}
                  onClick={() => setSelectedDate(date)}
                  className="group flex min-w-0 flex-col items-center rounded focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700">
                  <span className="flex h-28 w-full items-end justify-center border-b border-emerald-100 bg-emerald-50/50 px-1.5 pt-2">
                    <span aria-hidden="true" className={`w-full max-w-8 rounded-t group-hover:bg-emerald-700 ${date === selected.date ? "bg-emerald-800" : "bg-emerald-400"}`}
                      style={{ height: count ? `${count / max * 100}%` : "2px" }} />
                  </span>
                  <span aria-hidden="true" className="mt-2 h-5 text-[10px] font-medium text-slate-600 tabular-nums">
                    {period === 7 || index % 5 === 0 || date === data.throughDate ? shortDate(date) : ""}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-emerald-100 bg-white p-4">
          <h3 className="text-sm font-semibold text-slate-900">Theo trạng thái hiện tại</h3>
          <ul className="mt-4 space-y-3">
            {STATUSES.map((status) => {
              const count = byStatus.get(status) ?? 0;
              return (
                <li key={status}>
                  <div className="flex justify-between gap-3 text-xs">
                    <span className="text-slate-700">{BOOKING_STATUS_META[status].label}</span>
                    <span className="font-semibold text-slate-900 tabular-nums">{integer.format(count)} đơn</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-100" aria-hidden="true">
                    <div className={`h-full rounded-full ${STATUS_COLORS[status]}`} style={{ width: total ? `${count / total * 100}%` : "0%" }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </>
  );
}
