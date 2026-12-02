"use client";

import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { useToast } from "@/components/providers/ToastProvider";
import { getDisputes, resolveDispute } from "@/services/bookingService";
import type { IncidentDispute, ResolutionMethod } from "@/types/rental";
import { INCIDENT_TYPE_LABELS, RESOLUTION_LABELS, formatDateTime, formatVND } from "@/utils/format";

export default function AdminDisputesPage() {
  useBrowserStorage();
  const disputes = getDisputes().slice().sort((first, second) => Number(Boolean(first.resolvedAt)) - Number(Boolean(second.resolvedAt)));
  return <div className="space-y-6">
    <h1 className="text-2xl font-bold">Xử lý sự cố và tranh chấp</h1>
    {disputes.length === 0 && <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Chưa có báo cáo sự cố.</p>}
    <div className="space-y-3">{disputes.map((dispute) => <DisputeCard key={dispute.id} dispute={dispute} />)}</div>
  </div>;
}

function DisputeCard({ dispute }: { dispute: IncidentDispute }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || saving) return;
    const data = new FormData(event.currentTarget);
    setSaving(true);
    try {
      await resolveDispute(user, dispute.id, data.get("method") as ResolutionMethod, Number(data.get("amount")));
      setEditing(false);
      showToast("Đã lưu phương án xử lý sự cố.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không thể cập nhật sự cố.", "error");
    } finally {
      setSaving(false);
    }
  }

  return <article className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-mono text-xs text-slate-600">{dispute.bookingCode}</span>
      <h2 className="font-bold">{INCIDENT_TYPE_LABELS[dispute.incidentType]}</h2>
      <span className={`rounded-full px-2 py-0.5 text-xs ${dispute.resolvedAt ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
        {dispute.resolvedAt ? "Đã xử lý" : "Chờ xử lý"}
      </span>
    </div>
    <p className="text-sm">{dispute.description}</p>
    <p className="text-xs text-slate-600">{dispute.reportedByName} · {formatDateTime(dispute.createdAt)} · Đề xuất {formatVND(dispute.proposedAmount)}</p>
    {dispute.resolvedAt ? <p className="text-sm font-medium">{dispute.resolutionMethod && RESOLUTION_LABELS[dispute.resolutionMethod]} · {formatVND(dispute.agreedAmount ?? 0)}</p> : editing ? (
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3 border-t border-slate-100 pt-3 text-sm">
        <label>Phương án xử lý<select name="method" className="mt-1 block rounded-xl border border-slate-300 px-2 py-2">
          {Object.entries(RESOLUTION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>Số tiền xử lý (₫)<input name="amount" type="number" min={0} required defaultValue={dispute.proposedAmount} className="mt-1 block max-w-44 rounded-xl border border-slate-300 px-2 py-2" /></label>
        <button type="submit" disabled={saving} className="rounded-xl bg-emerald-600 px-3 py-2 font-semibold text-white disabled:opacity-50">Xác nhận xử lý</button>
        <button type="button" disabled={saving} className="px-2 py-2 text-slate-700" onClick={() => setEditing(false)}>Hủy</button>
      </form>
    ) : <button type="button" className="text-sm font-medium text-emerald-800 underline" onClick={() => setEditing(true)}>Xử lý báo cáo</button>}
  </article>;
}
