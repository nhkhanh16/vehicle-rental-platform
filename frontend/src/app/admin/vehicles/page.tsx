"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import ReviewActions from "@/components/admin/ReviewActions";
import { useAuth } from "@/components/providers/AuthProvider";
import { getAdminVehicles, reviewVehicle } from "@/services/vehicleService";
import type { Vehicle } from "@/types/rental";
import { VEHICLE_STATUS_META, formatVND } from "@/utils/format";

export default function AdminVehiclesPage() {
  const { user } = useAuth();
  const [reloadVersion, setReloadVersion] = useState(0);
  const [vehicleResult, setVehicleResult] = useState<{ version: number; vehicles: Vehicle[]; error?: string }>();

  const refresh = useCallback(() => setReloadVersion((version) => version + 1), []);

  useEffect(() => {
    let active = true;
    getAdminVehicles()
      .then((all) => {
        if (active) {
          setVehicleResult({
            version: reloadVersion,
            vehicles: all.sort((first, second) =>
              Number(first.status !== "PENDING") - Number(second.status !== "PENDING")),
          });
        }
      })
      .catch((reason: unknown) => {
        if (active) setVehicleResult({ version: reloadVersion, vehicles: [], error: reason instanceof Error ? reason.message : "Không tải được hồ sơ xe." });
      });
    return () => { active = false; };
  }, [reloadVersion]);

  const loading = vehicleResult?.version !== reloadVersion;
  const error = vehicleResult?.version === reloadVersion ? vehicleResult.error : "";
  const vehicles = vehicleResult?.version === reloadVersion ? vehicleResult.vehicles : [];

  return <div className="space-y-5">
    <h1 className="text-2xl font-bold">Kiểm duyệt xe đối tác</h1>
    {error && <p role="alert" className="text-sm text-rose-700">{error} <button type="button" className="underline" onClick={() => void refresh()}>Thử lại</button></p>}
    {loading && <p role="status" className="text-sm text-slate-600">Đang tải hồ sơ xe...</p>}
    {!loading && !error && vehicles.length === 0 && <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Chưa có hồ sơ xe.</p>}
    {vehicles.map((vehicle) => {
      const status = VEHICLE_STATUS_META[vehicle.status];
      const image = vehicle.images.find((item) => item.isPrimary) ?? vehicle.images[0];
      return <article key={vehicle.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start gap-4">
          {image && <Image unoptimized src={image.imageUrl} alt={vehicle.brandName + " " + vehicle.modelName} width={160} height={100} className="h-24 w-36 rounded-xl object-cover" />}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold">{vehicle.brandName} {vehicle.modelName} ({vehicle.manufactureYear})</h2>
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${status.className}`}>{status.label}</span>
            </div>
            <p className="text-sm text-slate-700">{vehicle.hostName} · {vehicle.licensePlate ?? "Chưa có biển số"} · {formatVND(vehicle.pricing.baseDailyPrice)}/ngày</p>
            <p className="text-sm text-slate-600">{vehicle.addressText}, {vehicle.district}, {vehicle.city}</p>
            {vehicle.description && <p className="text-sm text-slate-600">{vehicle.description}</p>}
            {vehicle.rejectionReason && <p className="text-sm text-rose-700">Lý do từ chối: {vehicle.rejectionReason}</p>}
          </div>
        </div>
        {user && vehicle.status === "PENDING" && <ReviewActions onReview={async (accepted, reason) => {
          await reviewVehicle(user, vehicle.id, accepted ? "ACTIVE" : "REJECTED", reason);
          await refresh();
        }} />}
      </article>;
    })}
  </div>;
}
