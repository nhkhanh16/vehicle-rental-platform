"use client";

import { useState, type FormEvent } from "react";
import { useToast } from "@/components/providers/ToastProvider";

export default function ReviewActions({ onReview }: { onReview: (accepted: boolean, reason?: string) => Promise<void> }) {
  const { showToast } = useToast();
  const [rejecting, setRejecting] = useState(false);
  const [saving, setSaving] = useState(false);

  async function review(accepted: boolean, reason?: string) {
    if (saving) return;
    setSaving(true);
    try {
      await onReview(accepted, reason);
      showToast(accepted ? "Đã duyệt hồ sơ." : "Đã từ chối hồ sơ.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không thể cập nhật hồ sơ.", "error");
    } finally {
      setSaving(false);
    }
  }

  function reject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get("reason");
    void review(false, String(reason));
  }

  return rejecting ? <form onSubmit={reject} className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3 text-sm">
    <label className="min-w-[12rem] flex-1">Lý do từ chối
      <input name="reason" required maxLength={500} disabled={saving} className="mt-1 block w-full rounded-xl border border-slate-300 p-2" />
    </label>
    <button type="submit" disabled={saving} className="rounded-xl bg-rose-700 px-3 py-2 font-medium text-white disabled:opacity-50">Xác nhận từ chối</button>
    <button type="button" disabled={saving} onClick={() => setRejecting(false)} className="rounded-xl border border-slate-300 px-3 py-2">Hủy</button>
  </form> : <div className="flex flex-wrap gap-2 text-sm">
    <button type="button" disabled={saving} onClick={() => review(true)} className="rounded-xl bg-emerald-600 px-3 py-2 font-semibold text-white disabled:opacity-50">Duyệt</button>
    <button type="button" disabled={saving} onClick={() => setRejecting(true)} className="rounded-xl border border-rose-300 px-3 py-2 font-medium text-rose-700 disabled:opacity-50">Từ chối</button>
  </div>;
}
