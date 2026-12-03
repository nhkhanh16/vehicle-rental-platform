"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MapPin, Search } from "lucide-react";
import VehicleCard from "@/components/vehicles/VehicleCard";
import { searchActiveVehicles } from "@/services/vehicleService";
import { BODY_TYPES, BodyType } from "@/types/catalog";
import { BODY_TYPE_LABELS } from "@/utils/format";
import { rentalPeriodError } from "@/utils/rentalTime";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { useAuth } from "@/components/providers/AuthProvider";
import { DEMO_MODE } from "@/services/demoMode";
import type { Vehicle } from "@/types/rental";

const CITIES = ["TP. Hồ Chí Minh", "Hà Nội", "Đà Nẵng"];

export default function HomePage() {
  const router = useRouter();
  const [selectedBody, setSelectedBody] = useState<BodyType | "">("");
  const [city, setCity] = useState("TP. Hồ Chí Minh");
  const [pickup, setPickup] = useState("");
  const [ret, setRet] = useState("");
  const [periodError, setPeriodError] = useState<string | null>(null);
  const { user } = useAuth();
  const hydrated = useBrowserStorage();
  const requestKey = JSON.stringify([selectedBody, city]);
  const [vehicleResult, setVehicleResult] = useState<{ key: string; vehicles: Vehicle[]; error?: string }>();

  useEffect(() => {
    if (!hydrated) return;
    const controller = new AbortController();
    searchActiveVehicles({ bodyType: selectedBody, city }, controller.signal)
      .then((vehicles) => setVehicleResult({ key: requestKey, vehicles }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setVehicleResult({ key: requestKey, vehicles: [], error: error instanceof Error ? error.message : "Không tải được danh sách xe." });
        }
      });
    return () => controller.abort();
  }, [hydrated, selectedBody, city, requestKey]);

  const vehiclesLoading = !hydrated || vehicleResult?.key !== requestKey;
  const vehiclesError = vehicleResult?.key === requestKey ? vehicleResult.error : "";
  const vehicles = vehicleResult?.key === requestKey ? vehicleResult.vehicles : [];

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const error = pickup || ret ? rentalPeriodError(pickup, ret) : null;
    setPeriodError(error);
    if (error) return;
    const params = new URLSearchParams({ city });
    if (pickup && ret) { params.set("pickup", pickup); params.set("return", ret); }
    router.push(`/vehicles?${params.toString()}`);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-8">
      {/* Khối tìm kiếm chính kết hợp ảnh minh họa */}
      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
        <div className="grid items-center gap-6 p-6 md:grid-cols-12 md:p-8">
          <div className="space-y-4 md:col-span-7">
            <div className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
              <MapPin className="h-3.5 w-3.5" />
              <span>TP. Hồ Chí Minh • Hà Nội • Đà Nẵng</span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
              Thuê xe tự lái theo lịch trình của bạn
            </h1>
            <p className="text-sm leading-relaxed text-zinc-500">
              Tìm kiếm xe phù hợp, xem giá thuê minh bạch theo ngày và đặt giữ
              chỗ trực tiếp với chủ xe.
            </p>

            <form
              onSubmit={handleSearch}
              className="grid gap-3 pt-1 sm:grid-cols-2"
            >
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500">
                  Thành phố
                </label>
                <select
                  aria-label="Thành phố"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
                >
                  <option value="">Tất cả khu vực</option>
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500">
                  Nhận xe
                </label>
                <input
                  type="datetime-local"
                  aria-label="Nhận xe"
                  value={pickup}
                  onChange={(e) => setPickup(e.target.value)}
                  className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500">
                  Trả xe
                </label>
                <input
                  type="datetime-local"
                  aria-label="Trả xe"
                  value={ret}
                  onChange={(e) => setRet(e.target.value)}
                  className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
                >
                  <Search className="h-4 w-4" />
                  <span>Tìm xe ngay</span>
                </button>
              </div>
              {periodError && <p className="text-sm text-rose-700 sm:col-span-2" role="alert">{periodError}</p>}
            </form>
          </div>

          <div className="relative h-56 overflow-hidden rounded-lg bg-zinc-100 md:col-span-5 md:h-72">
            <img
              src="https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=900&auto=format&fit=crop"
              alt="Thuê xe tự lái"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4 text-white">
              <p className="text-xs font-medium text-zinc-200">
              {DEMO_MODE ? "Giao xe tận nơi • Hợp đồng rõ ràng" : "Tự nhận xe • Báo giá trực tiếp từ hệ thống"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Danh sách xe kèm bộ lọc nhanh theo kiểu dáng */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-zinc-900">
            Xe đang sẵn sàng
          </h2>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedBody("")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedBody === ""
                  ? "bg-zinc-900 text-white"
                  : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              Tất cả
            </button>
            {BODY_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setSelectedBody(type)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  selectedBody === type
                    ? "bg-zinc-900 text-white"
                    : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                {BODY_TYPE_LABELS[type]}
              </button>
            ))}
          </div>
        </div>

        {vehiclesLoading ? (
          <p role="status" className="rounded-lg border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">Đang tải xe...</p>
        ) : vehiclesError ? (
          <p role="alert" className="rounded-lg border border-rose-200 bg-white p-8 text-center text-sm text-rose-700">Không tải được danh sách xe: {vehiclesError}</p>
        ) : vehicles.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
            Chưa có xe thuộc phân khúc này.{" "}
            <button
              type="button"
              onClick={() => setSelectedBody("")}
              className="font-medium text-zinc-900 underline"
            >
              Xem tất cả xe
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {vehicles.map((vehicle) => (
              <VehicleCard key={vehicle.id} vehicle={vehicle} />
            ))}
          </div>
        )}

        <div className="pt-1 text-right">
          <Link
            href="/vehicles"
            className="text-sm font-medium text-zinc-600 hover:text-zinc-900 hover:underline"
          >
            Mở trang tìm kiếm nâng cao →
          </Link>
        </div>
      </section>

      {/* Lối tắt chức năng */}
      <section className="grid gap-4 sm:grid-cols-2">
        <Link
          href={user?.role === "HOST" ? "/host/vehicles" : "/register"}
          className="rounded-lg border border-zinc-200 bg-white p-5 transition-colors hover:border-zinc-400"
        >
          <h3 className="text-sm font-semibold text-zinc-900">
            Kênh chủ xe →
          </h3>
          <p className="mt-1 text-xs text-zinc-500">
            Đăng xe cho thuê, quản lý lịch xe và theo dõi đơn đặt từ khách.
          </p>
        </Link>

        <Link
          href="/bookings"
          className="rounded-lg border border-zinc-200 bg-white p-5 transition-colors hover:border-zinc-400"
        >
          <h3 className="text-sm font-semibold text-zinc-900">
            Quản lý chuyến đi →
          </h3>
          <p className="mt-1 text-xs text-zinc-500">
            Xem đơn đặt xe, ký hợp đồng điện tử, bàn giao xe và đánh giá.
          </p>
        </Link>
      </section>
    </div>
  );
}
