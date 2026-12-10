"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import ReviewActions from "@/components/admin/ReviewActions";
import { useAuth } from "@/components/providers/AuthProvider";
import { getAllDocuments, reviewKycDocument } from "@/services/authService";
import type { UserDocument } from "@/types/rental";
import { DOC_TYPE_LABELS, VERIFICATION_STATUS_META, formatDateTime } from "@/utils/format";

export default function AdminKycPage() {
  const { user } = useAuth();
  const [documents, setDocuments] = useState<UserDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getAllDocuments(controller.signal)
      .then(setDocuments)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : "Vui lòng thử lại.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const orderedDocuments = documents.slice().sort((first, second) =>
    Number(first.verificationStatus !== "PENDING") - Number(second.verificationStatus !== "PENDING"));

  return <div className="space-y-5">
    <h1 className="text-2xl font-bold">Duyệt giấy tờ cá nhân</h1>
    {loading && <p role="status" className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Đang tải giấy tờ cá nhân...</p>}
    {error && <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">Không tải được giấy tờ cá nhân. {error}</p>}
    {!loading && !error && orderedDocuments.length === 0 && <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Chưa có giấy tờ cá nhân được gửi lên.</p>}
    {orderedDocuments.map((document) => {
      const meta = VERIFICATION_STATUS_META[document.verificationStatus];
      const frontImageUrl = document.frontImageUrl.replace(/^\/api\/v1\//, "/api/backend/");
      const backImageUrl = document.backImageUrl.replace(/^\/api\/v1\//, "/api/backend/");
      return <article key={document.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-semibold">{document.userName || `Thành viên #${document.userId}`}</h2>
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${meta.className}`}>{meta.label}</span>
        </div>
        <p className="text-sm text-slate-700">{DOC_TYPE_LABELS[document.docType]} · {document.docNumber}</p>
        <p className="text-xs text-slate-600">Ngày nộp {formatDateTime(document.createdAt)}{document.expiryDate && ` · Hết hạn ${document.expiryDate.split("-").reverse().join("/")}`}</p>
        {document.rejectionReason && <p className="text-sm text-rose-700">Lý do từ chối: {document.rejectionReason}</p>}
        <details className="rounded-xl bg-slate-50 p-3 text-sm">
          <summary className="cursor-pointer font-medium">Xem ảnh giấy tờ</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <figure><Image unoptimized src={frontImageUrl} width={360} height={200} alt="Giấy tờ mặt trước" className="h-44 w-full rounded-lg object-contain" /><figcaption>Mặt trước</figcaption></figure>
            <figure><Image unoptimized src={backImageUrl} width={360} height={200} alt="Giấy tờ mặt sau" className="h-44 w-full rounded-lg object-contain" /><figcaption>Mặt sau</figcaption></figure>
          </div>
        </details>
        {user && document.verificationStatus === "PENDING" && <ReviewActions onReview={(accepted, reason) =>
          reviewKycDocument(user, document.id, accepted ? "APPROVED" : "REJECTED", reason)
            .then(async () => setDocuments(await getAllDocuments()))} />}
      </article>;
    })}
  </div>;
}
