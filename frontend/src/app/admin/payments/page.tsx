"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import {
  approveAdminPayout,
  createAdminPayoutVnpay,
  getAdminPaymentSummary,
  getAdminTransactions,
  getPaymentConfig,
  verifyAdminPayoutVnpayReturn,
  type AdminPaymentSummary,
  type AdminTransactionItem,
} from "@/services/bookingService";
import { formatDateTime, formatVND } from "@/utils/format";

const TYPE_LABELS: Record<AdminTransactionItem["type"], string> = {
  DEPOSIT: "Thu cọc (DEPOSIT)",
  REFUND: "Hoàn cọc (REFUND)",
  HOST_PAYOUT: "Chi chủ xe (HOST_PAYOUT)",
};

const STATUS_BADGE: Record<AdminTransactionItem["status"], { label: string; className: string }> = {
  PENDING: { label: "PENDING", className: "bg-amber-100 text-amber-800" },
  COMPLETED: { label: "COMPLETED", className: "bg-emerald-100 text-emerald-800" },
  FAILED: { label: "FAILED", className: "bg-rose-100 text-rose-800" },
};

function AdminPaymentsContent() {
  const { user, ready } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [summary, setSummary] = useState<AdminPaymentSummary | null>(null);
  const [transactions, setTransactions] = useState<AdminTransactionItem[]>([]);
  const [vnpayEnabled, setVnpayEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [manualRefs, setManualRefs] = useState<Record<number, string>>({});

  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [bookingCodeFilter, setBookingCodeFilter] = useState("");
  const [gatewayTxFilter, setGatewayTxFilter] = useState("");

  const loadData = useCallback(async (signal?: AbortSignal) => {
    try {
      const [sum, list, cfg] = await Promise.all([
        getAdminPaymentSummary(signal),
        getAdminTransactions(
          {
            type: typeFilter || undefined,
            status: statusFilter || undefined,
            bookingCode: bookingCodeFilter || undefined,
            gatewayTxId: gatewayTxFilter || undefined,
          },
          signal,
        ),
        getPaymentConfig(signal),
      ]);
      setSummary(sum);
      setTransactions(list);
      setVnpayEnabled(cfg.vnpayEnabled);
    } catch (err) {
      if (!signal?.aborted) {
        showToast(err instanceof Error ? err.message : "Không tải được dữ liệu dòng tiền.", "error");
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [typeFilter, statusFilter, bookingCodeFilter, gatewayTxFilter, showToast]);

  useEffect(() => {
    if (!ready || !user || user.role !== "ADMIN") return;
    const txnRef = searchParams.get("vnp_TxnRef");
    const secureHash = searchParams.get("vnp_SecureHash");
    if (!txnRef || !txnRef.startsWith("PAYOUT") || !secureHash) return;

    const controller = new AbortController();
    verifyAdminPayoutVnpayReturn(searchParams.toString(), controller.signal)
      .then((res) => {
        showToast(res.message, res.paymentStatus === "COMPLETED" ? "success" : "error");
        router.replace("/admin/payments");
        void loadData();
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          showToast(err instanceof Error ? err.message : "Xác thực chi trả VNPay thất bại.", "error");
          router.replace("/admin/payments");
        }
      });
    return () => controller.abort();
  }, [ready, user, searchParams, router, showToast, loadData]);

  useEffect(() => {
    if (!ready || !user || user.role !== "ADMIN") return;
    const controller = new AbortController();
    Promise.all([
      getAdminPaymentSummary(controller.signal),
      getAdminTransactions(
        {
          type: typeFilter || undefined,
          status: statusFilter || undefined,
          bookingCode: bookingCodeFilter || undefined,
          gatewayTxId: gatewayTxFilter || undefined,
        },
        controller.signal,
      ),
      getPaymentConfig(controller.signal),
    ])
      .then(([sum, list, cfg]) => {
        setSummary(sum);
        setTransactions(list);
        setVnpayEnabled(cfg.vnpayEnabled);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          showToast(err instanceof Error ? err.message : "Không tải được dữ liệu dòng tiền.", "error");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [ready, user, typeFilter, statusFilter, bookingCodeFilter, gatewayTxFilter, showToast]);

  async function handleApproveManual(txId: number) {
    if (busyId !== null) return;
    setBusyId(txId);
    try {
      await approveAdminPayout(txId, manualRefs[txId]);
      showToast("Đã xác nhận chuyển khoản chi trả chủ xe.");
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Không thể duyệt chi trả.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handlePayVnpay(txId: number) {
    if (busyId !== null) return;
    setBusyId(txId);
    try {
      const res = await createAdminPayoutVnpay(txId);
      window.location.href = res.paymentUrl;
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Không tạo được liên kết VNPay.", "error");
      setBusyId(null);
    }
  }

  if (!ready) return <p className="p-6 text-sm text-zinc-600">Đang tải...</p>;
  if (!user || user.role !== "ADMIN") {
    return <p className="p-6 text-sm text-rose-700">Chỉ ADMIN mới có quyền truy cập trang quản lý dòng tiền.</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Quản lý dòng tiền & Chi trả chủ xe</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Theo dõi thu cọc, quỹ đang tạm giữ (escrow), chi hoàn cọc/chi trả chủ xe và doanh thu ròng thực tế của sàn.
        </p>
      </div>

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <p className="text-xs font-medium text-zinc-500">Tổng tiền thu vào (Inflow)</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">{formatVND(summary.totalInflow)}</p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <p className="text-xs font-medium text-zinc-500">Quỹ đang tạm giữ (Escrow Held)</p>
            <p className="mt-1 text-xl font-bold text-amber-700">{formatVND(summary.escrowHeld)}</p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <p className="text-xs font-medium text-zinc-500">Tổng chi ra (Đã chi / Chờ duyệt)</p>
            <p className="mt-1 text-xl font-bold text-sky-700">{formatVND(summary.totalOutflowCompleted)}</p>
            <p className="mt-0.5 text-xs text-amber-700">Chờ duyệt: {formatVND(summary.totalOutflowPending)}</p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <p className="text-xs font-medium text-zinc-500">Doanh thu ròng thực tế (Net Revenue)</p>
            <p className="mt-1 text-xl font-bold text-zinc-900">{formatVND(summary.netRevenue)}</p>
          </div>
        </div>
      )}

      <div className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:grid-cols-4">
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        >
          <option value="">Tất cả loại giao dịch</option>
          <option value="DEPOSIT">Thu cọc (DEPOSIT)</option>
          <option value="REFUND">Hoàn cọc (REFUND)</option>
          <option value="HOST_PAYOUT">Chi chủ xe (HOST_PAYOUT)</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="PENDING">PENDING</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="FAILED">FAILED</option>
        </select>
        <input
          type="text"
          value={bookingCodeFilter}
          onChange={(e) => setBookingCodeFilter(e.target.value)}
          placeholder="Tìm theo mã đơn (booking_code)..."
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          value={gatewayTxFilter}
          onChange={(e) => setGatewayTxFilter(e.target.value)}
          placeholder="Tìm mã đối soát (gateway_tx_id)..."
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
      </div>

      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        {loading ? (
          <p className="p-6 text-center text-sm text-zinc-600">Đang tải sổ cái giao dịch...</p>
        ) : transactions.length === 0 ? (
          <p className="p-6 text-center text-sm text-zinc-600">Không có giao dịch nào khớp bộ lọc.</p>
        ) : (
          <table className="min-w-full divide-y divide-zinc-200 text-sm">
            <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-3">Mã đơn / Thời gian</th>
                <th className="px-4 py-3">Loại</th>
                <th className="px-4 py-3">Người dùng</th>
                <th className="px-4 py-3">Số tiền</th>
                <th className="px-4 py-3">Cổng / Mã đối soát</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Duyệt chi chủ xe</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {transactions.map((tx) => {
                const badge = STATUS_BADGE[tx.status];
                const isPendingPayout = tx.type === "HOST_PAYOUT" && tx.status === "PENDING";
                return (
                  <tr key={tx.id}>
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-semibold text-zinc-900">{tx.bookingCode}</p>
                      <p className="text-xs text-zinc-500">{formatDateTime(tx.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3 font-medium text-zinc-800">{TYPE_LABELS[tx.type]}</td>
                    <td className="px-4 py-3 text-zinc-700">{tx.userName}</td>
                    <td className="px-4 py-3 font-bold text-zinc-900">{formatVND(tx.amount)}</td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs font-semibold text-zinc-700">{tx.gateway}</span>
                      {tx.gatewayTransactionId && (
                        <p className="font-mono text-xs text-zinc-500">{tx.gatewayTransactionId}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isPendingPayout && (
                        <div className="flex flex-col items-end gap-1.5">
                          <input
                            type="text"
                            value={manualRefs[tx.id] ?? ""}
                            onChange={(e) => setManualRefs((prev) => ({ ...prev, [tx.id]: e.target.value }))}
                            placeholder={`Mã đối soát (mặc định SETTLE-BK${tx.bookingId})`}
                            className="w-56 rounded-lg border border-zinc-300 px-2.5 py-1 text-xs"
                          />
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === tx.id}
                              onClick={() => handleApproveManual(tx.id)}
                              className="rounded-lg bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                            >
                              Xác nhận đã chuyển
                            </button>
                            {vnpayEnabled && (
                              <button
                                type="button"
                                disabled={busyId === tx.id}
                                onClick={() => handlePayVnpay(tx.id)}
                                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                              >
                                Chi qua VNPay
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default function AdminPaymentsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-zinc-600">Đang tải...</p>}>
      <AdminPaymentsContent />
    </Suspense>
  );
}
