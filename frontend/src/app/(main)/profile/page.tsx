"use client";

import ProfileEditor from "./ProfileEditor";
import SignInRequired from "@/components/auth/SignInRequired";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { vietnamInputTime } from "@/utils/rentalTime";
import { FormEvent, useEffect, useState } from "react";
import { FileCheck2, ShieldCheck, Upload } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { getDocumentsByUser, submitKycDocument } from "@/services/authService";
import { DEMO_MODE } from "@/services/demoMode";
import type { DocType, User, UserDocument } from "@/types/rental";
import {
  DOC_TYPE_LABELS,
  VERIFICATION_STATUS_META,
} from "@/utils/format";

export default function ProfilePage() {
  const { user, ready } = useAuth();
  const hydrated = useBrowserStorage();
  if (!ready || !hydrated) return <p className="p-8 text-center" role="status">Đang tải hồ sơ...</p>;
  if (!user) return <SignInRequired next="/profile" />;
  return <Profile key={user.id} user={user} />;
}

function Profile({ user }: { user: User }) {
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  const [docType, setDocType] = useState<DocType>("DRIVER_LICENSE");
  const [docNumber, setDocNumber] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [today] = useState(() => vietnamInputTime(Date.now()).slice(0, 10));
  const [docs, setDocs] = useState<UserDocument[]>([]);
  const [documentsError, setDocumentsError] = useState("");

  const canSubmit = user.role === "RENTER" || user.role === "HOST";

  useEffect(() => {
    const controller = new AbortController();
    getDocumentsByUser(user.id, controller.signal)
      .then(setDocs)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setDocumentsError(error instanceof Error ? error.message : "Không thể tải hồ sơ.");
        }
      });
    return () => controller.abort();
  }, [user.id]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const frontImage = data.get("front");
    const backImage = data.get("back");
    if (!(frontImage instanceof File) || !(backImage instanceof File)) {
      showToast("Vui lòng chọn ảnh hai mặt giấy tờ.", "error");
      return;
    }
    setSaving(true);
    try {
      await submitKycDocument(user, { docType, docNumber, frontImage, backImage, expiryDate: expiryDate || undefined });
      setDocs(await getDocumentsByUser(user.id));
      form.reset();
      setDocNumber("");
      setExpiryDate("");
      showToast("Đã gửi giấy tờ cá nhân để xác minh.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không thể gửi hồ sơ.", "error");
    } finally {
      setSaving(false);
    }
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
              {[user.phone, user.email].filter(Boolean).join(" • ") || "Chưa cập nhật liên hệ"}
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

      <ProfileEditor user={user} />

      {canSubmit && <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6"
      >
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <FileCheck2 className="h-4 w-4 text-emerald-600" />
          <span>Giấy tờ cá nhân (CCCD / Bằng lái xe)</span>
        </h2>

        <p className="mt-2 text-sm text-slate-600">
          {DEMO_MODE ? "Ảnh mẫu chỉ được lưu trên trình duyệt này." : "Ảnh giấy tờ được lưu trong kho riêng và chỉ bạn cùng nhân viên có quyền mới xem được."}
        </p>
        <fieldset disabled={saving} className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Loại giấy tờ
            </label>
            <select
              aria-label="Loại giấy tờ"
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
              aria-label="Số giấy tờ"
              inputMode="numeric"
              pattern="[0-9]{9,15}"
              maxLength={15}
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
              aria-label="Ngày hết hạn"
              min={today}
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <label className="text-sm">Ảnh mặt trước<input className="mt-1 w-full text-xs" name="front" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
          <label className="text-sm">Ảnh mặt sau<input className="mt-1 w-full text-xs" name="back" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
        </fieldset>

        <button
          type="submit"
          disabled={saving}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500"
        >
          <Upload className="h-4 w-4" />
          <span>{saving ? "Đang gửi..." : "Gửi giấy tờ để xác minh"}</span>
        </button>
      </form>}

      {canSubmit && <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-slate-900">Hồ sơ đã nộp</h2>
        {documentsError && <p role="alert" className="mt-2 text-sm text-rose-700">Không tải được hồ sơ. {documentsError}</p>}
        {docs.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            Bạn chưa nộp giấy tờ cá nhân nào.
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
      </div>}
    </div>
  );
}
