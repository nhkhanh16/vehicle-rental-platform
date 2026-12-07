"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import VehicleCard from "@/components/vehicles/VehicleCard";
import { filterAvailableVehicles, searchActiveVehicles } from "@/services/vehicleService";
import { getBookingError } from "@/services/bookingService";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { rentalPeriodError } from "@/utils/rentalTime";
import type { Vehicle } from "@/types/rental";
import {
  BODY_TYPES,
  BodyType,
  FUEL_TYPES,
  FuelType,
  TRANSMISSION_TYPES,
  TransmissionType,
} from "@/types/catalog";
import {
  BODY_TYPE_LABELS,
  FUEL_TYPE_LABELS,
  TRANSMISSION_LABELS,
} from "@/utils/format";

const VEHICLES_PER_PAGE = 6;

function VehiclesContent() {
  const searchParams = useSearchParams();
  return <VehicleSearch key={searchParams.toString()} searchParams={searchParams} />;
}

function VehicleSearch({ searchParams }: { searchParams: URLSearchParams }) {
  const hydrated = useBrowserStorage();
  const [pickup, setPickup] = useState(searchParams.get("pickup") || "");
  const [dropoff, setDropoff] = useState(searchParams.get("return") || "");
  const [city, setCity] = useState(searchParams.get("city") || "");
  const [query, setQuery] = useState("");
  const [bodyType, setBodyType] = useState<BodyType | "">(
    () => BODY_TYPES.find((type) => type === searchParams.get("bodyType")) ?? "",
  );
  const [transmission, setTransmission] = useState<TransmissionType | "">("");
  const [fuelType, setFuelType] = useState<FuelType | "">("");
  const [minSeats, setMinSeats] = useState<number>(0);
  const [page, setPage] = useState(1);
  const requestKey = JSON.stringify([city, query, bodyType, transmission, fuelType, minSeats, pickup, dropoff]);
  const [vehicleResult, setVehicleResult] = useState<{ key: string; vehicles: Vehicle[]; error?: string }>();

  const periodError = pickup || dropoff ? rentalPeriodError(pickup, dropoff) : null;

  useEffect(() => {
    if (!hydrated || periodError) return;
    const controller = new AbortController();
    searchActiveVehicles({ city, query, bodyType, transmission, fuelType, minSeats }, controller.signal)
      .then(async (result) => {
        const available = pickup
          ? await filterAvailableVehicles(result, pickup, dropoff, controller.signal)
          : result;
        const vehicles = available.filter((vehicle) => !pickup || !getBookingError(vehicle, pickup, dropoff));
        if (!controller.signal.aborted) setVehicleResult({ key: requestKey, vehicles });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setVehicleResult({ key: requestKey, vehicles: [], error: error instanceof Error ? error.message : "Không tải được xe." });
        }
      });
    return () => controller.abort();
  }, [hydrated, periodError, city, query, bodyType, transmission, fuelType, minSeats, pickup, dropoff, requestKey]);

  const loading = !hydrated || (!periodError && vehicleResult?.key !== requestKey);
  const loadError = vehicleResult?.key === requestKey ? vehicleResult.error : "";
  const vehicles = periodError || vehicleResult?.key !== requestKey ? [] : vehicleResult.vehicles;
  const pageCount = Math.max(1, Math.ceil(vehicles.length / VEHICLES_PER_PAGE));
  const currentPage = Math.min(page, pageCount);
  const firstVehicle = (currentPage - 1) * VEHICLES_PER_PAGE;
  const pageVehicles = vehicles.slice(firstVehicle, firstVehicle + VEHICLES_PER_PAGE);

  function resetFilters() {
    setPage(1);
    setPickup("");
    setDropoff("");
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
        {periodError && <p className="mt-1 text-sm text-rose-700" role="status">{periodError}</p>}
        <p className="mt-1 text-sm text-slate-500">
          Hiện có <span className="font-semibold text-slate-900">{loading ? "…" : vehicles.length}</span>{" "}
          xe phù hợp sẵn sàng phục vụ
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        <aside onChangeCapture={() => setPage(1)} className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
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

          <label className="block text-xs font-medium text-slate-600">Nhận xe
            <input type="datetime-local" value={pickup} onChange={(event) => setPickup(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <label className="block text-xs font-medium text-slate-600">Trả xe
            <input type="datetime-local" value={dropoff} onChange={(event) => setDropoff(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </label>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Tên xe hoặc quận/huyện
            </label>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                aria-label="Tên xe hoặc quận/huyện"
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
              aria-label="Thành phố"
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
              aria-label="Kiểu dáng"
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
              aria-label="Hộp số"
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
              aria-label="Nhiên liệu"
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
              aria-label="Số chỗ tối thiểu"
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
          {loadError ? (
            <p role="alert" className="rounded-2xl border border-rose-200 bg-white p-8 text-center text-sm text-rose-700">Không tải được xe: {loadError}</p>
          ) : loading ? (
            <p role="status" className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Đang tải xe phù hợp...</p>
          ) : vehicles.length === 0 ? (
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
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {pageVehicles.map((vehicle) => (
                  <VehicleCard key={vehicle.id} vehicle={vehicle} period={pickup ? { pickup, return: dropoff } : undefined} />
                ))}
              </div>
              {pageCount > 1 && (
                <nav aria-label="Phân trang danh sách xe" className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    onClick={() => setPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:border-emerald-300 hover:text-emerald-800 disabled:opacity-50"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Trang trước
                  </button>
                  <p role="status" className="text-center text-sm font-medium text-slate-600">
                    Trang {currentPage} / {pageCount}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPage(currentPage + 1)}
                    disabled={currentPage === pageCount}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:border-emerald-300 hover:text-emerald-800 disabled:opacity-50"
                  >
                    Trang sau
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </nav>
              )}
            </>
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
