"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ListFilter, RefreshCw } from "lucide-react";
import CashFlowOverview from "@/components/admin/CashFlowOverview";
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
import { DEMO_MODE } from "@/services/demoMode";

const TYPE_LABELS: Record<AdminTransactionItem["type"], string> = {
  DEPOSIT: "Thu cọc",
  REFUND: "Hoàn cọc",
  HOST_PAYOUT: "Chi chủ xe",
};

const STATUS_BADGE: Record<AdminTransactionItem["status"], { label: string; className: string }> = {
  PENDING: { label: "Đang chờ", className: "bg-amber-100 text-amber-800" },
  COMPLETED: { label: "Đã ghi nhận", className: "bg-emerald-100 text-emerald-800" },
  FAILED: { label: "Thất bại", className: "bg-rose-100 text-rose-800" },
};

const PRESETS = [
  { label: "Tất cả", type: "", status: "" },
  { label: "Chờ chi chủ xe", type: "HOST_PAYOUT", status: "PENDING" },
  { label: "Hoàn cọc", type: "REFUND", status: "" },
  { label: "Giao dịch lỗi", type: "", status: "FAILED" },
];
const fieldClass = "mt-1.5 min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-emerald-700";

function AdminPaymentsContent() {
  const { user, ready } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [summary, setSummary] = useState<AdminPaymentSummary | null>(null);
  const [ledger, setLedger] = useState<{ key: string; transactions: AdminTransactionItem[]; error?: string }>();
  const [summaryFailed, setSummaryFailed] = useState(false);
  const [payoutSandboxEnabled, setPayoutSandboxEnabled] = useState(false);
  const [revision, setRevision] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [manualRefs, setManualRefs] = useState<Record<number, string>>({});

  const [typeFilter, setTypeFilter] = useState(() => searchParams.get("type") ?? "");
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get("status") ?? "");
  const [bookingCodeFilter, setBookingCodeFilter] = useState("");
  const [gatewayTxFilter, setGatewayTxFilter] = useState("");

  const ledgerKey = JSON.stringify([typeFilter, statusFilter, bookingCodeFilter, gatewayTxFilter, revision, user?.id]);
  const loading = ledger?.key !== ledgerKey;
  const transactions = loading ? [] : ledger.transactions;

  useEffect(() => {
    if (!ready || user?.role !== "ADMIN" || DEMO_MODE) return;
    const txnRef = searchParams.get("vnp_TxnRef");
    const secureHash = searchParams.get("vnp_SecureHash");
    if (!txnRef || !txnRef.startsWith("PAYOUT") || !secureHash) return;

    const controller = new AbortController();
    verifyAdminPayoutVnpayReturn(searchParams.toString(), controller.signal)
      .then((res) => {
        showToast(res.message, res.paymentStatus === "COMPLETED" ? "success" : "error");
        router.replace("/admin/payments");
        setRevision((value) => value + 1);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          showToast(err instanceof Error ? err.message : "Không xác thực được quyết toán mô phỏng qua VNPay Sandbox.", "error");
          router.replace("/admin/payments");
        }
      });
    return () => controller.abort();
  }, [ready, user, searchParams, router, showToast]);

  useEffect(() => {
    if (!ready || user?.role !== "ADMIN" || DEMO_MODE) return;
    const controller = new AbortController();
    getAdminPaymentSummary(controller.signal).then((data) => {
      setSummary(data);
      setSummaryFailed(false);
    }).catch(() => {
      if (!controller.signal.aborted) setSummaryFailed(true);
    });
    getPaymentConfig(controller.signal).then((config) => setPayoutSandboxEnabled(config.payoutSandboxEnabled)).catch(() => {
      if (!controller.signal.aborted) setPayoutSandboxEnabled(false);
    });
    return () => controller.abort();
  }, [ready, user, revision]);

  useEffect(() => {
    if (!ready || user?.role !== "ADMIN" || DEMO_MODE) return;
    const controller = new AbortController();
    const delay = window.setTimeout(() => {
      getAdminTransactions({
        type: typeFilter || undefined,
        status: statusFilter || undefined,
        bookingCode: bookingCodeFilter || undefined,
        gatewayTxId: gatewayTxFilter || undefined,
      }, controller.signal).then((items) => {
        if (!controller.signal.aborted) setLedger({ key: ledgerKey, transactions: items });
      }).catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLedger({ key: ledgerKey, transactions: [], error: error instanceof Error ? error.message : "Không tải được giao dịch." });
        }
      });
    }, 200);
    return () => {
      window.clearTimeout(delay);
      controller.abort();
    };
  }, [ready, user, ledgerKey, typeFilter, statusFilter, bookingCodeFilter, gatewayTxFilter]);

  async function handleApproveManual(tx: AdminTransactionItem) {
    if (busyId !== null) return;
    if (!window.confirm(`Ghi nhận đã chuyển ${formatVND(tx.amount)} cho ${tx.userName}, đơn ${tx.bookingCode}?`)) return;
    setBusyId(tx.id);
    try {
      await approveAdminPayout(tx.id, manualRefs[tx.id]);
      showToast("Đã ghi nhận khoản chi cho chủ xe.");
      setRevision((value) => value + 1);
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
      window.location.assign(res.paymentUrl);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Không tạo được liên kết VNPay.", "error");
      setBusyId(null);
    }
  }

  if (!ready) return <p className="p-6 text-sm text-zinc-600">Đang tải...</p>;
  if (!user || user.role !== "ADMIN") {
    return <p className="p-6 text-sm text-rose-700">Chỉ ADMIN mới có quyền truy cập trang quản lý dòng tiền.</p>;
  }
  if (DEMO_MODE) return <p className="p-6 text-sm text-zinc-700">Sổ giao dịch khả dụng khi kết nối backend.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Quản lý dòng tiền</h1>
          <p className="mt-1 text-sm text-zinc-600">Đối soát giao dịch và xử lý các khoản chi cho chủ xe.</p>
        </div>
        <button type="button" onClick={() => setRevision((value) => value + 1)} disabled={loading || busyId !== null}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:opacity-50">
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Làm mới
        </button>
      </div>

      {summaryFailed && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">Không tải được thống kê mới. Bấm Làm mới để thử lại.</p>}
      {summary ? <CashFlowOverview summary={summary} /> : !summaryFailed && (
        <p role="status" className="rounded-2xl border border-zinc-200 bg-white p-5 text-sm text-zinc-600">Đang tải thống kê dòng tiền…</p>
      )}

      <section aria-labelledby="ledger-title" className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
        <div>
          <h2 id="ledger-title" className="flex items-center gap-2 text-lg font-bold text-zinc-900">
            <ListFilter className="h-5 w-5 text-emerald-700" aria-hidden="true" /> Sổ giao dịch
          </h2>
          <p className="mt-1 text-sm text-zinc-600">Bộ lọc áp dụng cho sổ giao dịch bên dưới.</p>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Bộ lọc nhanh">
          {PRESETS.map(({ label, type, status }) => {
            const active = typeFilter === type && statusFilter === status && !bookingCodeFilter && !gatewayTxFilter;
            return <button key={label} type="button" aria-pressed={active} onClick={() => {
              setTypeFilter(type);
              setStatusFilter(status);
              setBookingCodeFilter("");
              setGatewayTxFilter("");
            }} className={`min-h-10 rounded-full border px-3.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-emerald-700 ${active ? "border-emerald-700 bg-emerald-700 text-white" : "border-zinc-200 text-zinc-700 hover:bg-emerald-50"}`}>
              {label}
            </button>;
          })}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="min-w-0 text-sm font-medium text-zinc-700">Loại giao dịch
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={fieldClass}>
              <option value="">Tất cả</option>
              {Object.entries(TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="min-w-0 text-sm font-medium text-zinc-700">Trạng thái
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={fieldClass}>
              <option value="">Tất cả</option>
              {Object.entries(STATUS_BADGE).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="min-w-0 text-sm font-medium text-zinc-700">Mã đơn
            <input value={bookingCodeFilter} onChange={(e) => setBookingCodeFilter(e.target.value)} placeholder="Tìm theo mã đơn" className={fieldClass} />
          </label>
          <label className="min-w-0 text-sm font-medium text-zinc-700">Mã đối soát
            <input value={gatewayTxFilter} onChange={(e) => setGatewayTxFilter(e.target.value)} placeholder="Tìm theo mã đối soát" className={fieldClass} />
          </label>
        </div>

        {!loading && !ledger.error && <p className="text-sm text-zinc-600" role="status">{transactions.length} giao dịch</p>}
        <div className="overflow-x-auto rounded-xl border border-zinc-200" tabIndex={0} role="region" aria-label="Bảng giao dịch">
        {loading ? (
          <p className="p-6 text-center text-sm text-zinc-600" role="status">Đang tải giao dịch…</p>
        ) : ledger.error ? (
          <p className="p-6 text-center text-sm text-rose-800" role="alert">{ledger.error}</p>
        ) : transactions.length === 0 ? (
          <p className="p-6 text-center text-sm text-zinc-600">Không có giao dịch nào khớp bộ lọc.</p>
        ) : (
          <table className="min-w-full divide-y divide-zinc-200 text-sm">
            <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-3">Mã đơn / Thời gian</th>
                <th className="px-4 py-3">Loại</th>
                <th className="px-4 py-3">Người dùng</th>
                <th className="px-4 py-3 text-right">Số tiền</th>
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
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-zinc-900">
                      {tx.type === "DEPOSIT" ? "+" : "−"}{formatVND(tx.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-semibold text-zinc-700">
                        {tx.gateway === "VNPAY" ? (tx.type === "HOST_PAYOUT" ? "VNPay Sandbox · Mô phỏng" : "VNPay")
                          : tx.type === "HOST_PAYOUT" ? "Ghi nhận thủ công" : "Mô phỏng"}
                      </span>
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
                            aria-label={`Mã đối soát cho đơn ${tx.bookingCode}`}
                            value={manualRefs[tx.id] ?? ""}
                            onChange={(e) => setManualRefs((prev) => ({ ...prev, [tx.id]: e.target.value }))}
                            placeholder={`Mã đối soát (mặc định SETTLE-BK${tx.bookingId})`}
                            className="w-56 rounded-lg border border-zinc-300 px-2.5 py-1 text-xs"
                          />
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={busyId !== null}
                              onClick={() => handleApproveManual(tx)}
                              className="min-h-9 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              Xác nhận đã chuyển
                            </button>
                            {payoutSandboxEnabled && (
                              <button
                                type="button"
                                disabled={busyId !== null}
                                onClick={() => handlePayVnpay(tx.id)}
                                className="min-h-9 rounded-xl border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                              >
                                Mô phỏng qua VNPay Sandbox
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
      </section>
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
