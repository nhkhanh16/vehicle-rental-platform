import Link from "next/link";
import { MapPin, Star } from "lucide-react";
import { Vehicle } from "@/types/rental";
import {
  BODY_TYPE_LABELS,
  FUEL_TYPE_LABELS,
  TRANSMISSION_LABELS,
  formatVND,
} from "@/utils/format";

export default function VehicleCard({ vehicle, period }: { vehicle: Vehicle; period?: { pickup: string; return: string } }) {
  const primaryImage =
    vehicle.images.find((img) => img.isPrimary)?.imageUrl ||
    vehicle.images[0]?.imageUrl;

  return (
    <Link
      href={`/vehicles/${vehicle.id}${period ? "?" + new URLSearchParams(period) : ""}`}
      className="flex flex-col overflow-hidden rounded-lg border border-zinc-200 bg-white transition-colors hover:border-zinc-400"
    >
      <div className="relative h-44 w-full bg-zinc-100">
        {primaryImage && (
          <img
            src={primaryImage}
            alt={`${vehicle.brandName} ${vehicle.modelName}`}
            className="h-full w-full object-cover"
          />
        )}
        <span className="absolute left-2.5 top-2.5 rounded bg-white/90 px-2 py-0.5 text-[11px] font-medium text-zinc-800">
          {BODY_TYPE_LABELS[vehicle.bodyType]}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">
              {vehicle.brandName} {vehicle.modelName} ({vehicle.manufactureYear})
            </h3>
            <p className="mt-1 flex items-center gap-1 text-xs text-zinc-500">
              <MapPin className="h-3.5 w-3.5" />
              {vehicle.district}, {vehicle.city}
            </p>
          </div>
          <span className="flex items-center gap-1 text-xs font-medium text-zinc-700">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {vehicle.ratingAvg?.toFixed(1) ?? "—"}
          </span>
        </div>

        <p className="mt-3 border-t border-zinc-100 pt-2.5 text-xs text-zinc-500">
          {TRANSMISSION_LABELS[vehicle.transmission]} • {vehicle.seats} chỗ •{" "}
          {FUEL_TYPE_LABELS[vehicle.fuelType]}
        </p>

        <div className="mt-auto flex items-baseline justify-between pt-3">
          <span className="text-xs text-zinc-400">
            {vehicle.tripCount ?? "—"} chuyến
          </span>
          <span className="text-base font-bold text-zinc-900">
            {formatVND(vehicle.pricing.baseDailyPrice)}
            <span className="text-xs font-normal text-zinc-500"> / ngày</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
