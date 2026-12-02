"use client";

import Image from "next/image";
import ReviewActions from "@/components/admin/ReviewActions";
import { useAuth } from "@/components/providers/AuthProvider";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { getAllVehicles, reviewVehicle } from "@/services/vehicleService";
import { VEHICLE_STATUS_META, formatVND } from "@/utils/format";

export default function AdminVehiclesPage() {
  const { user } = useAuth();
  useBrowserStorage();
  const vehicles = getAllVehicles().filter((vehicle) => vehicle.hostId > 0).sort((first, second) =>
    Number(first.status !== "PENDING") - Number(second.status !== "PENDING"));

  return <div className="space-y-5">
    <h1 className="text-2xl font-bold">Kiểm duyệt xe đối tác</h1>
    {vehicles.length === 0 && <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Chưa có hồ sơ xe.</p>}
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
            <p className="text-sm text-slate-700">{vehicle.hostName} · {vehicle.licensePlate} · {formatVND(vehicle.pricing.baseDailyPrice)}/ngày</p>
            <p className="text-sm text-slate-600">{vehicle.addressText}, {vehicle.district}, {vehicle.city}</p>
            {vehicle.description && <p className="text-sm text-slate-600">{vehicle.description}</p>}
            {vehicle.rejectionReason && <p className="text-sm text-rose-700">Lý do từ chối: {vehicle.rejectionReason}</p>}
          </div>
        </div>
        {user && vehicle.status === "PENDING" && <ReviewActions onReview={(accepted, reason) =>
          reviewVehicle(user, vehicle.id, accepted ? "ACTIVE" : "REJECTED", reason)} />}
      </article>;
    })}
  </div>;
}
