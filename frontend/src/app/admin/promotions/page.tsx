"use client";

import { FormEvent, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useToast } from "@/components/providers/ToastProvider";
import {
  createPromotion,
  getPromotions,
  togglePromotionStatus,
} from "@/services/bookingService";
import { DiscountType, Promotion } from "@/types/rental";
import { formatVND } from "@/utils/format";

export default function AdminPromotionsPage() {
  const { showToast } = useToast();
  const [promos, setPromos] = useState<Promotion[]>([]);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<DiscountType>("PERCENT");
  const [discountValue, setDiscountValue] = useState(15);
  const [minOrderValue, setMinOrderValue] = useState(500000);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPromos(getPromotions());
  }, []);

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      createPromotion({
        code,
        discountType,
        discountValue,
        maxDiscountAmount: discountType === "PERCENT" ? 300000 : undefined,
        minOrderValue,
        validFrom: new Date().toISOString(),
        validTo: "2027-12-31T23:59:59Z",
        usageLimit: 100,
        isActive: true,
      });
      setCode("");
      setPromos(getPromotions());
      showToast("Đã tạo mã khuyến mãi mới.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tạo mã");
    }
  }

  function handleToggle(id: number) {
    setPromos(togglePromotionStatus(id));
    showToast("Đã cập nhật trạng thái mã.");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Quản lý Mã khuyến mãi
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Tạo và bật/tắt mã giảm giá áp dụng khi khách đặt xe.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 bg-white p-5"
      >
        <h2 className="mb-4 text-base font-semibold text-slate-900">
          Tạo mã khuyến mãi mới
        </h2>
        <div className="grid gap-4 sm:grid-cols-4">
          <input
            type="text"
            required
            placeholder="Mã (VD: TET2027)"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase focus:border-emerald-600 focus:outline-none"
          />
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as DiscountType)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          >
            <option value="PERCENT">Phần trăm (%)</option>
            <option value="FIXED">Số tiền cố định (VND)</option>
          </select>
          <input
            type="number"
            required
            value={discountValue}
            onChange={(e) => setDiscountValue(Number(e.target.value))}
            placeholder="Giá trị giảm"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
          <input
            type="number"
            required
            value={minOrderValue}
            onChange={(e) => setMinOrderValue(Number(e.target.value))}
            placeholder="Đơn tối thiểu"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500"
        >
          <Plus className="h-4 w-4" />
          <span>Tạo mã</span>
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Mã</th>
              <th className="px-4 py-3">Mức giảm</th>
              <th className="px-4 py-3">Đơn tối thiểu</th>
              <th className="px-4 py-3">Đã dùng</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {promos.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-mono font-bold text-slate-900">
                  {p.code}
                </td>
                <td className="px-4 py-3">
                  {p.discountType === "PERCENT"
                    ? `${p.discountValue}%`
                    : formatVND(p.discountValue)}
                </td>
                <td className="px-4 py-3">{formatVND(p.minOrderValue)}</td>
                <td className="px-4 py-3">
                  {p.usedCount}/{p.usageLimit}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      p.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {p.isActive ? "Đang bật" : "Đã tắt"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleToggle(p.id)}
                    className="text-xs font-medium text-sky-600 hover:underline"
                  >
                    {p.isActive ? "Tắt mã" : "Bật mã"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
