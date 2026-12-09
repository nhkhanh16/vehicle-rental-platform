import Link from "next/link";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Clock3, Wallet } from "lucide-react";
import type { AdminPaymentSummary } from "@/services/bookingService";
import { formatVND } from "@/utils/format";

export default function CashFlowOverview({
  summary,
  href,
}: {
  summary: AdminPaymentSummary;
  href?: string;
}) {
  const metrics = [
    { label: "Cọc đã thu", value: summary.totalInflow, icon: ArrowDownLeft, color: "bg-emerald-100 text-emerald-800" },
    { label: "Cọc đang giữ", value: summary.escrowHeld, icon: Wallet, color: "bg-sky-100 text-sky-800" },
    { label: "Chi đã ghi nhận", value: summary.totalOutflowCompleted, icon: ArrowUpRight, color: "bg-rose-100 text-rose-800" },
    { label: "Phần sàn giữ ước tính", value: summary.netRevenue, icon: Wallet, color: "bg-zinc-100 text-zinc-700" },
  ];
  const breakdown = [
    { label: "Hoàn cọc đã ghi sổ", amount: summary.recordedRefunds, color: "bg-rose-500" },
    { label: "Chi chủ xe đã ghi sổ", amount: summary.recordedHostPayouts, color: "bg-emerald-600" },
    { label: "Khoản chi đang chờ", amount: summary.totalOutflowPending, color: "bg-amber-500" },
    { label: "Chủ xe chưa yêu cầu", amount: summary.unrequestedPayoutAmount, color: "bg-sky-600" },
  ];
  const max = Math.max(...breakdown.map(({ amount }) => amount), 1);

  return (
    <section aria-label="Thống kê dòng tiền" className="space-y-4 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-zinc-900">Thống kê dòng tiền</h2>
          <p className="mt-1 text-sm text-zinc-600">Toàn thời gian · Nguồn dữ liệu từ sổ giao dịch GoRide</p>
        </div>
        {href && <Link href={href} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
          Mở sổ giao dịch <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>}
      </div>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-4">
            <span className={`inline-grid h-8 w-8 place-items-center rounded-lg ${color}`}>
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <dt className="mt-3 text-sm font-medium text-zinc-600">{label}</dt>
            <dd className="mt-1 break-words text-lg font-bold tabular-nums text-zinc-900">{formatVND(value)}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <h3 className="text-sm font-semibold text-zinc-900">Chi và nghĩa vụ chi trả</h3>
          <ul className="mt-4 space-y-3">
            {breakdown.map(({ label, amount, color }) => (
              <li key={label}>
                <div className="flex flex-wrap justify-between gap-x-3 text-sm">
                  <span className="text-zinc-600">{label}</span>
                  <span className="font-semibold tabular-nums text-zinc-900">{formatVND(amount)}</span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-zinc-100" aria-hidden="true">
                  <div className={`h-full rounded-full ${color}`} style={{ width: `${amount / max * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
            <Clock3 className="h-4 w-4 text-amber-700" aria-hidden="true" /> Quyết toán chủ xe
          </h3>
          <dl className="mt-3 space-y-3 text-sm">
            <div>
              <dt className="text-zinc-600">Yêu cầu chờ admin</dt>
              <dd className="mt-1 font-semibold text-zinc-900">{summary.pendingPayoutCount} yêu cầu</dd>
            </div>
            <div className="border-t border-zinc-100 pt-3">
              <dt className="text-zinc-600">Chuyến đã xong, chưa yêu cầu rút</dt>
              <dd className="mt-1 font-semibold text-zinc-900">{summary.unrequestedPayoutCount} chuyến · {formatVND(summary.unrequestedPayoutAmount)}</dd>
            </div>
          </dl>
          {href && <Link href="/admin/payments?type=HOST_PAYOUT&status=PENDING" className="mt-4 inline-flex items-center gap-1.5 rounded font-semibold text-emerald-700 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-700">
            Xem yêu cầu chờ chi <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>}
        </div>
      </div>
      <p className="text-xs leading-relaxed text-zinc-600">
        Phần sàn giữ được ước tính sau khi trừ khoản đã ghi chi, khoản chờ chi, cọc đang giữ và khoản chủ xe chưa yêu cầu. Số liệu sổ giao dịch có thể bao gồm giao dịch mô phỏng.
      </p>
    </section>
  );
}
