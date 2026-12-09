import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Fuel, ImageOff, MapPin, Settings2, Star, UsersRound } from "lucide-react";
import type { Vehicle } from "@/types/rental";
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
  const name = [vehicle.brandName, vehicle.modelName].join(" ");
  const location = [vehicle.district, vehicle.city].filter(Boolean).join(", ");
  const specs = [
    { icon: Settings2, label: TRANSMISSION_LABELS[vehicle.transmission] },
    { icon: UsersRound, label: `${vehicle.seats} chỗ` },
    { icon: Fuel, label: FUEL_TYPE_LABELS[vehicle.fuelType] },
  ];

  return (
    <Link
      href={`/vehicles/${vehicle.id}${period ? "?" + new URLSearchParams(period) : ""}`}
      className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/5 hover:border-emerald-300 hover:shadow-lg hover:shadow-emerald-950/8 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700 motion-safe:transition-[border-color,box-shadow]"
    >
      <div className="relative isolate aspect-[8/5] overflow-hidden bg-slate-100">
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 text-sm text-slate-600" aria-hidden={Boolean(primaryImage)}>
          <ImageOff className="h-6 w-6 text-slate-400" aria-hidden="true" />
          <span>Chưa có ảnh xe</span>
        </div>
        {primaryImage && (
          <Image
            key={primaryImage}
            src={primaryImage}
            alt={name}
            fill
            unoptimized
            sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
            className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.04]"
            onError={(event) => {
              event.currentTarget.style.visibility = "hidden";
            }}
          />
        )}
        <span className="absolute top-3 left-3 rounded-full border border-white/70 bg-white/95 px-3 py-1 text-xs font-semibold text-slate-800 shadow-sm">
          {BODY_TYPE_LABELS[vehicle.bodyType]}
        </span>
        {(vehicle.ratingAvg ?? 0) > 0 && (
          <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-sm" aria-label={`Đánh giá ${vehicle.ratingAvg?.toFixed(1)} trên 5 sao`}>
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-600" aria-hidden="true" />
            {vehicle.ratingAvg?.toFixed(1)}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <h3 className="wrap-anywhere text-lg leading-snug font-semibold tracking-tight text-slate-900 group-hover:text-emerald-800">
          {name} <span className="text-sm font-medium text-slate-600">{vehicle.manufactureYear}</span>
        </h3>
        {(location || vehicle.tripCount != null) && (
          <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-sm text-slate-600">
            {location && <p className="flex min-w-0 items-start gap-1.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span className="wrap-anywhere">{location}</span>
            </p>}
            {vehicle.tripCount != null && <span className="text-xs">{vehicle.tripCount} chuyến</span>}
          </div>
        )}

        <ul aria-label="Thông số xe" className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 pb-4 text-xs font-medium text-slate-700">
          {specs.map(({ icon: Icon, label }) => (
            <li key={label} className="inline-flex items-center gap-1.5">
              <Icon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl bg-emerald-50 px-3.5 py-3 motion-safe:transition-colors group-hover:bg-emerald-100">
          <span className="min-w-0">
            <span className="text-lg font-bold tracking-tight text-emerald-900 tabular-nums">{formatVND(vehicle.pricing.baseDailyPrice)}</span>
            <span className="text-xs text-emerald-900"> / ngày</span>
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
            Xem xe <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}
