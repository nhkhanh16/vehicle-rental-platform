"use client";

import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { useToast } from "@/components/providers/ToastProvider";
import { getAllVehicles, updateVehicleStatus } from "@/services/vehicleService";
import { Vehicle } from "@/types/rental";
import { VEHICLE_STATUS_META, formatVND } from "@/utils/format";

export default function AdminVehiclesPage() {
  const { showToast } = useToast();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  useEffect(() => {
    setVehicles(getAllVehicles());
  }, []);

  function handleApprove(id: number) {
    setVehicles(updateVehicleStatus(id, "ACTIVE"));
    showToast("Đã duyệt xe hoạt động.");
  }

  function handleConfirmReject(id: number) {
    setVehicles(
      updateVehicleStatus(
        id,
        "REJECTED",
        rejectReason.trim() || "Thông tin xe chưa hợp lệ"
      )
    );
    setRejectingId(null);
    setRejectReason("");
    showToast("Đã từ chối xe.");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Kiểm duyệt Xe đối tác
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Duyệt xe mới đăng ký trước khi hiển thị công khai cho khách thuê.
        </p>
      </div>

      <div className="space-y-3">
        {vehicles.map((v) => {
          const meta = VEHICLE_STATUS_META[v.status];
          return (
            <div
              key={v.id}
              className="rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-4">
                  <img
                    src={v.images[0]?.imageUrl}
                    alt={v.modelName}
                    className="h-16 w-24 rounded-xl object-cover"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">
                        {v.brandName} {v.modelName} ({v.manufactureYear})
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Chủ xe: {v.hostName} • Biển số: {v.licensePlate} •{" "}
                      {formatVND(v.pricing.baseDailyPrice)}/ngày
                    </p>
                    {v.rejectionReason && (
                      <p className="mt-1 text-xs text-rose-600">
                        Lý do từ chối: {v.rejectionReason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  {v.status !== "ACTIVE" && (
                    <button
                      type="button"
                      onClick={() => handleApprove(v.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Duyệt</span>
                    </button>
                  )}
                  {v.status !== "REJECTED" && (
                    <button
                      type="button"
                      onClick={() => {
                        setRejectingId(v.id);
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

              {rejectingId === v.id && (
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
                    onClick={() => handleConfirmReject(v.id)}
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
