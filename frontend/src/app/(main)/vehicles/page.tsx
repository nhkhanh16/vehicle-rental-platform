"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import VehicleCard from "@/components/vehicles/VehicleCard";
import { searchActiveVehicles } from "@/services/vehicleService";
import {
  BODY_TYPES,
  BodyType,
  FUEL_TYPES,
  FuelType,
  TRANSMISSION_TYPES,
  TransmissionType,
} from "@/types/catalog";
import { Vehicle } from "@/types/rental";
import {
  BODY_TYPE_LABELS,
  FUEL_TYPE_LABELS,
  TRANSMISSION_LABELS,
} from "@/utils/format";

function VehiclesContent() {
  const searchParams = useSearchParams();
  const [city, setCity] = useState(searchParams.get("city") || "");
  const [query, setQuery] = useState("");
  const [bodyType, setBodyType] = useState<BodyType | "">("");
  const [transmission, setTransmission] = useState<TransmissionType | "">("");
  const [fuelType, setFuelType] = useState<FuelType | "">("");
  const [minSeats, setMinSeats] = useState<number>(0);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  useEffect(() => {
    setVehicles(
      searchActiveVehicles({
        city,
        query,
        bodyType,
        transmission,
        fuelType,
        minSeats: minSeats || undefined,
      })
    );
  }, [city, query, bodyType, transmission, fuelType, minSeats]);

  function resetFilters() {
    setCity("");
    setQuery("");
    setBodyType("");
    setTransmission("");
    setFuelType("");
    setMinSeats(0);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Tìm kiếm xe tự lái
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Hiện có <span className="font-semibold text-slate-900">{vehicles.length}</span>{" "}
          xe phù hợp sẵn sàng phục vụ
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        <aside className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <SlidersHorizontal className="h-4 w-4 text-emerald-600" />
              <span>Bộ lọc</span>
            </h2>
            <button
              type="button"
              onClick={resetFilters}
              className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
            >
              <RotateCcw className="h-3 w-3" />
              Đặt lại
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Tên xe hoặc quận/huyện
            </label>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="VD: Camry, Quận 7..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-300 py-2 pl-8 pr-3 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Thành phố
            </label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            >
              <option value="">Tất cả khu vực</option>
              <option value="TP. Hồ Chí Minh">TP. Hồ Chí Minh</option>
              <option value="Hà Nội">Hà Nội</option>
              <option value="Đà Nẵng">Đà Nẵng</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Kiểu dáng
            </label>
            <select
              value={bodyType}
              onChange={(e) => setBodyType(e.target.value as BodyType | "")}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            >
              <option value="">Tất cả</option>
              {BODY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {BODY_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Hộp số
            </label>
            <select
              value={transmission}
              onChange={(e) =>
                setTransmission(e.target.value as TransmissionType | "")
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            >
              <option value="">Tất cả</option>
              {TRANSMISSION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TRANSMISSION_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Nhiên liệu
            </label>
            <select
              value={fuelType}
              onChange={(e) => setFuelType(e.target.value as FuelType | "")}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            >
              <option value="">Tất cả</option>
              {FUEL_TYPES.map((f) => (
                <option key={f} value={f}>
                  {FUEL_TYPE_LABELS[f]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Số chỗ tối thiểu
            </label>
            <select
              value={minSeats}
              onChange={(e) => setMinSeats(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            >
              <option value={0}>Tất cả</option>
              <option value={4}>Từ 4 chỗ</option>
              <option value={5}>Từ 5 chỗ</option>
              <option value={7}>Từ 7 chỗ</option>
            </select>
          </div>
        </aside>

        <div className="lg:col-span-3">
          {vehicles.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <p className="text-sm text-slate-500">
                Không có xe nào khớp với bộ lọc hiện tại.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-3 text-sm font-medium text-emerald-600 hover:underline"
              >
                Xóa bộ lọc
              </button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {vehicles.map((v) => (
                <VehicleCard key={v.id} vehicle={v} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VehiclesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-sm text-slate-500">
          Đang tải danh sách xe...
        </div>
      }
    >
      <VehiclesContent />
    </Suspense>
  );
}
