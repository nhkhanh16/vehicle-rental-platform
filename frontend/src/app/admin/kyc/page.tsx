"use client";

import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { useToast } from "@/components/providers/ToastProvider";
import { getAllDocuments, reviewKycDocument } from "@/services/authService";
import { UserDocument } from "@/types/rental";
import {
  DOC_TYPE_LABELS,
  VERIFICATION_STATUS_META,
} from "@/utils/format";

export default function AdminKycPage() {
  const { showToast } = useToast();
  const [docs, setDocs] = useState<UserDocument[]>([]);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  useEffect(() => {
    setDocs(getAllDocuments());
  }, []);

  function handleApprove(id: number) {
    setDocs(reviewKycDocument(id, "APPROVED"));
    showToast("Đã duyệt hồ sơ KYC.");
  }

  function handleConfirmReject(id: number) {
    setDocs(
      reviewKycDocument(
        id,
        "REJECTED",
        rejectReason.trim() || "Ảnh giấy tờ chưa rõ nét"
      )
    );
    setRejectingId(null);
    setRejectReason("");
    showToast("Đã từ chối hồ sơ.");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Duyệt hồ sơ xác minh KYC
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Kiểm tra CCCD và Giấy phép lái xe của thành viên.
        </p>
      </div>

      <div className="space-y-3">
        {docs.map((doc) => {
          const meta = VERIFICATION_STATUS_META[doc.verificationStatus];
          return (
            <div
              key={doc.id}
              className="rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">
                      {doc.userName || `Thành viên #${doc.userId}`}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
                    >
                      {meta.label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Loại: <strong>{DOC_TYPE_LABELS[doc.docType]}</strong> • Số:{" "}
                    <span className="font-mono">{doc.docNumber}</span>
                  </p>
                  {doc.rejectionReason && (
                    <p className="mt-1 text-xs text-rose-600">
                      Lý do từ chối: {doc.rejectionReason}
                    </p>
                  )}
                </div>

                <div className="flex gap-2">
                  {doc.verificationStatus !== "APPROVED" && (
                    <button
                      type="button"
                      onClick={() => handleApprove(doc.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Duyệt</span>
                    </button>
                  )}
                  {doc.verificationStatus !== "REJECTED" && (
                    <button
                      type="button"
                      onClick={() => {
                        setRejectingId(doc.id);
                        setRejectReason("");
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-300 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Từ chối</span>
                    </button>
                  )}
                </div>
              </div>

              {rejectingId === doc.id && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <input
                    type="text"
                    placeholder="Nhập lý do từ chối..."
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-rose-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleConfirmReject(doc.id)}
                    className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-medium text-white"
                  >
                    Xác nhận từ chối
                  </button>
                  <button
                    type="button"
                    onClick={() => setRejectingId(null)}
                    className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-600"
                  >
                    Hủy
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
