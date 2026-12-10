"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import SignInRequired from "@/components/auth/SignInRequired";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import {
  getHostEarnings,
  requestHostPayout,
  type HostEarningItem,
} from "@/services/bookingService";
import { formatDateTime, formatVND } from "@/utils/format";

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  ELIGIBLE: { label: "Chờ rút tiền", className: "bg-emerald-100 text-emerald-800" },
  PENDING: { label: "Chờ Admin duyệt", className: "bg-amber-100 text-amber-800" },
  COMPLETED: { label: "Đã chi trả", className: "bg-sky-100 text-sky-800" },
  NOT_APPLICABLE: { label: "Không có số dư rút", className: "bg-slate-100 text-slate-600" },
  FAILED: { label: "Thất bại", className: "bg-rose-100 text-rose-800" },
};

export default function HostEarningsPage() {
  const { user, ready } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<HostEarningItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestingId, setRequestingId] = useState<number | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await getHostEarnings(signal);
      setItems(data);
      setError(null);
    } catch (err) {
      if (!signal?.aborted) {
        setError(err instanceof Error ? err.message : "Không tải được doanh thu chủ xe.");
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!ready || !user || user.role !== "HOST") return;
    const controller = new AbortController();
    getHostEarnings(controller.signal)
      .then((data) => {
        setItems(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Không tải được doanh thu chủ xe.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [ready, user]);

  async function handleRequestPayout(bookingId: number) {
    if (requestingId !== null) return;
    setRequestingId(bookingId);
    try {
      await requestHostPayout(bookingId);
      showToast("Đã gửi yêu cầu rút tiền tới Admin.");
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Không gửi được yêu cầu rút tiền.", "error");
    } finally {
      setRequestingId(null);
    }
  }

  if (!ready) return <p className="p-8 text-center text-sm text-slate-600">Đang tải...</p>;
  if (!user) return <SignInRequired next="/host/earnings" />;
  if (user.role !== "HOST") {
    return <p className="p-8 text-center text-sm text-rose-700">Chỉ tài khoản chủ xe mới truy cập được trang này.</p>;
  }

  const eligibleTotal = items
    .filter((i) => i.payoutStatus === "ELIGIBLE")
    .reduce((sum, i) => sum + i.payoutAmount, 0);
  const pendingTotal = items
    .filter((i) => i.payoutStatus === "PENDING")
    .reduce((sum, i) => sum + i.payoutAmount, 0);
  const completedTotal = items
    .filter((i) => i.payoutStatus === "COMPLETED")
    .reduce((sum, i) => sum + i.payoutAmount, 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Doanh thu & Rút tiền chủ xe</h1>
        <p className="mt-1 text-sm text-slate-600">
          Quyết toán phần tiền sàn chi trả từ khoản cọc giữ chỗ sau khi trừ 15% phí hoa hồng trên các chuyến đã hoàn tất.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Có thể yêu cầu rút</p>
          <p className="mt-1 text-xl font-bold text-emerald-700">{formatVND(eligibleTotal)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Đang chờ Admin duyệt</p>
          <p className="mt-1 text-xl font-bold text-amber-700">{formatVND(pendingTotal)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Đã ghi nhận quyết toán</p>
          <p className="mt-1 text-xl font-bold text-sky-700">{formatVND(completedTotal)}</p>
        </div>
      </div>

      {loading ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          Đang tải danh sách chuyến đi hoàn tất...
        </p>
      ) : error ? (
        <p className="rounded-2xl border border-rose-200 bg-white p-6 text-center text-sm text-rose-700">{error}</p>
      ) : items.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          Chưa có chuyến đi nào ở trạng thái hoàn tất.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Đơn / Xe</th>
                <th className="px-4 py-3">Tổng đơn</th>
                <th className="px-4 py-3">Cọc giữ hộ (30%)</th>
                <th className="px-4 py-3">Tiền mặt nhận</th>
                <th className="px-4 py-3">Thực nhận từ sàn</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => {
                const badge = STATUS_BADGE[item.payoutStatus] ?? STATUS_BADGE.NOT_APPLICABLE;
                return (
                  <tr key={item.bookingId}>
                    <td className="px-4 py-3">
                      <Link href={`/bookings/${item.bookingId}`} className="font-mono text-xs font-semibold text-emerald-700 hover:underline">
                        {item.bookingCode}
                      </Link>
                      <p className="font-medium text-slate-900">{item.vehicleTitle}</p>
                      <p className="text-xs text-slate-500">
                        {formatDateTime(item.pickupTime)} → {formatDateTime(item.returnTime)}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-medium">{formatVND(item.totalAmount)}</td>
                    <td className="px-4 py-3">{formatVND(item.onlineHoldAmount)}</td>
                    <td className="px-4 py-3">{formatVND(item.directPayAmount)}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">{formatVND(item.payoutAmount)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${badge.className}`}>
                        {item.payoutStatus === "COMPLETED" && item.payoutGateway === "VNPAY" ? "Hoàn tất mô phỏng" : badge.label}
                      </span>
                      {item.gatewayTransactionId && (
                        <p className="mt-1 font-mono text-[11px] text-slate-500">
                          Ref: {item.gatewayTransactionId}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {item.payoutStatus === "ELIGIBLE" && (
                        <button
                          type="button"
                          disabled={requestingId === item.bookingId}
                          onClick={() => handleRequestPayout(item.bookingId)}
                          className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                        >
                          {requestingId === item.bookingId ? "Đang gửi..." : "Yêu cầu rút tiền"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
