"use client";

import Image from "next/image";
import { ImageOff, MapPin } from "lucide-react";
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
  const pendingCount = vehicles.filter((vehicle) => vehicle.status === "PENDING").length;

  return <div className="@container space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Kiểm duyệt xe đối tác</h1>
      {!loading && !error && <p className="rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-sm text-slate-700">
        <strong className="text-emerald-800">{pendingCount}</strong> chờ duyệt · {vehicles.length} hồ sơ
      </p>}
    </header>
    {error && <p role="alert" className="text-sm text-rose-700">{error} <button type="button" className="underline" onClick={() => void refresh()}>Thử lại</button></p>}
    {loading && <p role="status" className="text-sm text-slate-600">Đang tải hồ sơ xe...</p>}
    {!loading && !error && vehicles.length === 0 && <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Chưa có hồ sơ xe.</p>}
    {vehicles.map((vehicle) => {
      const status = VEHICLE_STATUS_META[vehicle.status];
      const image = vehicle.images.find((item) => item.isPrimary) ?? vehicle.images[0];
      const name = `${vehicle.brandName} ${vehicle.modelName}`;
      const location = [vehicle.addressText, vehicle.district, vehicle.city].filter(Boolean).join(", ");
      return <article key={vehicle.id} aria-labelledby={`vehicle-${vehicle.id}-title`}
        className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-4 rounded-2xl border border-emerald-100 bg-white p-3.5 shadow-sm shadow-emerald-950/5 @md:grid-cols-[9rem_minmax(0,1fr)] @md:gap-5 @md:p-5 @3xl:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_minmax(0,15rem)]">
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-100 @md:aspect-[8/5]">
          <div className="absolute inset-0 grid place-content-center justify-items-center gap-1 px-1 text-center text-[11px] text-slate-600"
            aria-hidden={Boolean(image)}>
            <ImageOff className="h-5 w-5 text-slate-500" aria-hidden="true" />
            Chưa có ảnh
          </div>
          {image && <Image key={image.imageUrl} unoptimized src={image.imageUrl} alt={name} fill className="object-cover"
            onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />}
        </div>

        <div className="min-w-0 space-y-3">
          <div className="space-y-1.5">
            <h2 id={`vehicle-${vehicle.id}-title`} className="wrap-anywhere text-base font-semibold tracking-tight text-slate-900 @md:text-lg">
              {name} <span className="text-sm font-medium text-slate-600">{vehicle.manufactureYear}</span>
            </h2>
            {location && <p className="flex items-start gap-1.5 text-sm text-slate-600">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span className="wrap-anywhere">{location}</span>
            </p>}
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-slate-100 pt-3 text-sm @2xl:grid-cols-3">
            <div className="min-w-0">
              <dt className="text-xs text-slate-600">Chủ xe</dt>
              <dd className="wrap-anywhere font-medium text-slate-900">{vehicle.hostName}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-slate-600">Biển số</dt>
              <dd className="wrap-anywhere font-medium text-slate-900">{vehicle.licensePlate ?? "Chưa có"}</dd>
            </div>
            <div className="col-span-2 min-w-0 @2xl:col-span-1">
              <dt className="text-xs text-slate-600">Giá thuê theo ngày</dt>
              <dd className="wrap-anywhere font-semibold text-emerald-800 tabular-nums">{formatVND(vehicle.pricing.baseDailyPrice)}</dd>
            </div>
          </dl>
          {vehicle.description && <p className="wrap-anywhere text-sm leading-relaxed text-slate-600">{vehicle.description}</p>}
        </div>

        <div role="group" aria-label="Trạng thái và xử lý hồ sơ"
          className="col-span-full min-w-0 space-y-3 rounded-xl border border-emerald-100 bg-emerald-50/65 p-3 @3xl:col-span-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">Trạng thái hồ sơ</span>
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${status.className}`}>{status.label}</span>
          </div>
          {vehicle.rejectionReason && <p className="wrap-anywhere text-sm text-rose-700">
            <strong>Lý do từ chối:</strong> {vehicle.rejectionReason}
          </p>}
          {user && vehicle.status === "PENDING" && <ReviewActions onReview={async (accepted, reason) => {
            await reviewVehicle(user, vehicle.id, accepted ? "ACTIVE" : "REJECTED", reason);
            refresh();
          }} />}
        </div>
      </article>;
    })}
  </div>;
}
