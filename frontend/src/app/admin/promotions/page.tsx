"use client";

import { useState, type FormEvent } from "react";
import AdminAccess from "@/components/auth/AdminAccess";
import { useAuth } from "@/components/providers/AuthProvider";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { useToast } from "@/components/providers/ToastProvider";
import { createPromotion, getPromotions, togglePromotionStatus } from "@/services/bookingService";
import { DEMO_MODE } from "@/services/demoMode";
import type { DiscountType } from "@/types/rental";
import { formatDateTime, formatVND } from "@/utils/format";
import { rentalTime, vietnamInputTime } from "@/utils/rentalTime";

const input = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm";
const button = "rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-50";

export default function AdminPromotionsPage() {
  return <AdminAccess adminOnly><PromotionAccess /></AdminAccess>;
}

function PromotionAccess() {
  if (!DEMO_MODE) {
    return <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Quản lý khuyến mãi chưa được nối với API; chức năng này chỉ khả dụng trong chế độ demo.</p>;
  }
  return <PromotionManager />;
}

function PromotionManager() {
  const { user } = useAuth();
  const { showToast } = useToast();
  useBrowserStorage();
  const [discountType, setDiscountType] = useState<DiscountType>("PERCENT");
  const [saving, setSaving] = useState(false);
  const [now] = useState(() => Date.now());
  const promos = getPromotions();

  async function run(action: () => Promise<unknown>, message: string) {
    if (saving) return;
    setSaving(true);
    try {
      await action();
      showToast(message);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không thể cập nhật khuyến mãi.", "error");
    } finally {
      setSaving(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const max = Number(fields.get("maximum"));
    void run(async () => {
      await createPromotion(user, {
        code: String(fields.get("code")), discountType,
        discountValue: Number(fields.get("value")), minOrderValue: Number(fields.get("minimum")),
        maxDiscountAmount: discountType === "PERCENT" && max ? max : undefined,
        validFrom: String(fields.get("start") || new Date().toISOString()),
        validTo: String(fields.get("end")), usageLimit: Number(fields.get("limit")), isActive: true,
      });
      form.reset();
    }, "Đã tạo mã khuyến mãi.");
  }

  return <div className="space-y-6">
    <h1 className="text-2xl font-bold">Quản lý mã khuyến mãi</h1>
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">Tạo mã mới</h2>
      <fieldset disabled={saving} className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <label>Mã khuyến mãi<input name="code" className={input + " uppercase"} minLength={2} maxLength={30} required /></label>
        <label>Loại giảm giá<select className={input} value={discountType} onChange={(event) => setDiscountType(event.target.value as DiscountType)}>
          <option value="PERCENT">Phần trăm (%)</option><option value="FIXED">Số tiền (₫)</option>
        </select></label>
        <label>Mức giảm<input name="value" className={input} type="number" min={1} max={discountType === "PERCENT" ? 100 : undefined} required /></label>
        <label>Giá trị đơn tối thiểu (₫)<input name="minimum" className={input} type="number" min={0} defaultValue={0} required /></label>
        <label>Bắt đầu (giờ Việt Nam)<input name="start" className={input} type="datetime-local" /><span className="text-xs text-slate-500">Để trống nếu áp dụng ngay</span></label>
        <label>Hết hạn (giờ Việt Nam)<input name="end" className={input} type="datetime-local" min={vietnamInputTime(now)} required /></label>
        <label>Giới hạn lượt dùng<input name="limit" className={input} type="number" min={1} defaultValue={100} required /></label>
        {discountType === "PERCENT" && <label>Mức giảm tối đa (₫)<input name="maximum" className={input} type="number" min={1} /></label>}
      </fieldset>
      <button type="submit" className={button} disabled={saving}>Tạo mã</button>
    </form>

    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Danh sách mã khuyến mãi</caption>
        <thead className="bg-slate-50 text-slate-700"><tr>
          {["Mã", "Mức giảm", "Đơn tối thiểu", "Hiệu lực", "Đã dùng", "Trạng thái", "Thao tác"].map((label) =>
            <th key={label} scope="col" className="whitespace-nowrap px-4 py-3 font-medium">{label}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-slate-200">
          {promos.map((promo) => {
            const expired = rentalTime(promo.validTo) < now;
            const status = !promo.isActive ? "Đang tắt" : expired ? "Hết hạn" :
              promo.usedCount >= promo.usageLimit ? "Hết lượt" : rentalTime(promo.validFrom) > now ? "Chưa bắt đầu" : "Đang áp dụng";
            return <tr key={promo.id}>
              <th scope="row" className="px-4 py-3 font-mono">{promo.code}</th>
              <td className="whitespace-nowrap px-4 py-3">{promo.discountType === "PERCENT" ? promo.discountValue + "%" : formatVND(promo.discountValue)}
                {promo.maxDiscountAmount && <p className="text-xs text-slate-600">Tối đa {formatVND(promo.maxDiscountAmount)}</p>}</td>
              <td className="whitespace-nowrap px-4 py-3">{formatVND(promo.minOrderValue)}</td>
              <td className="whitespace-nowrap px-4 py-3 text-xs">{formatDateTime(promo.validFrom)}<br />{formatDateTime(promo.validTo)}</td>
              <td className="whitespace-nowrap px-4 py-3">{promo.usedCount}/{promo.usageLimit}</td>
              <td className="whitespace-nowrap px-4 py-3">{status}</td>
              <td className="whitespace-nowrap px-4 py-3">{(promo.isActive || !expired) && <button type="button" disabled={saving}
                className="font-medium text-emerald-800 underline disabled:opacity-50"
                onClick={() => { if (user) void run(() => togglePromotionStatus(user, promo.id), "Đã cập nhật mã."); }}>
                {promo.isActive ? "Tắt mã" : "Bật mã"}</button>}</td>
            </tr>;
          })}
        </tbody>
      </table>
      {!promos.length && <p className="p-4 text-sm text-slate-600">Chưa có mã khuyến mãi.</p>}
    </div>
  </div>;
}
