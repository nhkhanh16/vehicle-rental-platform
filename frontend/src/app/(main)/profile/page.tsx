"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { FileCheck2, ShieldCheck, Upload } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { getDocumentsByUser, submitKycDocument } from "@/services/authService";
import { DocType, UserDocument } from "@/types/rental";
import {
  DOC_TYPE_LABELS,
  VERIFICATION_STATUS_META,
} from "@/utils/format";

export default function ProfilePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [docs, setDocs] = useState<UserDocument[]>([]);
  const [docType, setDocType] = useState<DocType>("DRIVER_LICENSE");
  const [docNumber, setDocNumber] = useState("");
  const [expiryDate, setExpiryDate] = useState("2030-12-31");

  useEffect(() => {
    if (user) {
      setDocs(getDocumentsByUser(user.id));
    }
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 text-center">
        <p className="text-sm text-slate-500">
          Vui lòng đăng nhập để xem hồ sơ và xác minh giấy tờ.
        </p>
        <Link
          href="/login"
          className="mt-3 inline-block rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white"
        >
          Đăng nhập ngay
        </Link>
      </div>
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    submitKycDocument({
      userId: user.id,
      userName: user.fullName,
      docType,
      docNumber,
      frontImageUrl:
        "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&auto=format&fit=crop",
      backImageUrl:
        "https://images.unsplash.com/photo-1554224154-26032ffc0d07?w=600&auto=format&fit=crop",
      expiryDate,
    });
    setDocNumber("");
    setDocs(getDocumentsByUser(user.id));
    showToast("Đã gửi hồ sơ xác minh thành công!");
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {user.fullName}
            </h1>
            <p className="text-sm text-slate-500">
              {user.email} • {user.phone}
            </p>
          </div>
          <div className="text-right">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              {user.role}
            </span>
            <p className="mt-1 text-xs text-slate-500">
              Điểm uy tín: <strong>{user.reputationScore}/100</strong>
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6"
      >
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <FileCheck2 className="h-4 w-4 text-emerald-600" />
          <span>Xác minh giấy tờ (CCCD / Bằng lái xe)</span>
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Loại giấy tờ
            </label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value as DocType)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="DRIVER_LICENSE">Giấy phép lái xe</option>
              <option value="CITIZEN_ID">Căn cước công dân</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Số giấy tờ *
            </label>
            <input
              type="text"
              required
              placeholder="VD: 079099001234"
              value={docNumber}
              onChange={(e) => setDocNumber(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Ngày hết hạn
            </label>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500"
        >
          <Upload className="h-4 w-4" />
          <span>Gửi hồ sơ xác minh</span>
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-slate-900">Hồ sơ đã nộp</h2>
        {docs.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            Bạn chưa nộp giấy tờ xác minh nào.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {docs.map((doc) => {
              const meta = VERIFICATION_STATUS_META[doc.verificationStatus];
              return (
                <div
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3.5 text-sm"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {DOC_TYPE_LABELS[doc.docType]} —{" "}
                      <span className="font-mono">{doc.docNumber}</span>
                    </p>
                    {doc.rejectionReason && (
                      <p className="text-xs text-rose-600">
                        Lý do từ chối: {doc.rejectionReason}
                      </p>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
                  >
                    {meta.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
