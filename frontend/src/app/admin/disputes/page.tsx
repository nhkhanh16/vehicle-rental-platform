"use client";

import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/providers/ToastProvider";
import { getDisputes, resolveDispute } from "@/services/bookingService";
import { IncidentDispute } from "@/types/rental";
import { INCIDENT_TYPE_LABELS, formatVND } from "@/utils/format";

export default function AdminDisputesPage() {
  const { showToast } = useToast();
  const [disputes, setDisputes] = useState<IncidentDispute[]>([]);

  useEffect(() => {
    setDisputes(getDisputes());
  }, []);

  function handleResolve(id: number, amount: number) {
    setDisputes(resolveDispute(id, "SELF_SETTLED", amount));
    showToast("Đã chốt phương án giải quyết sự cố.");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Xử lý Sự cố &amp; Tranh chấp
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Theo dõi và phân xử các báo cáo hư hỏng, phạt nguội hoặc trả xe trễ.
        </p>
      </div>

      <div className="space-y-3">
        {disputes.map((d) => (
          <div
            key={d.id}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-slate-500">
                  {d.bookingCode}
                </span>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  {INCIDENT_TYPE_LABELS[d.incidentType]}
                </span>
                {d.resolvedAt && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" /> Đã giải quyết
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {d.description}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Người báo cáo: {d.reportedByName} • Đề xuất:{" "}
                <strong>{formatVND(d.proposedAmount)}</strong>
              </p>
            </div>

            {!d.resolvedAt && (
              <button
                type="button"
                onClick={() => handleResolve(d.id, d.proposedAmount)}
                className="shrink-0 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-500"
              >
                Chốt phương án giải quyết
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
