"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, CarFront, ClipboardList, KeyRound, MapPin, Search, ShieldCheck } from "lucide-react";
import HomeHero from "@/components/home/HomeHero";
import VehicleCard from "@/components/vehicles/VehicleCard";
import { searchActiveVehicles } from "@/services/vehicleService";
import { BODY_TYPES, BodyType } from "@/types/catalog";
import { BODY_TYPE_LABELS } from "@/utils/format";
import { rentalPeriodError } from "@/utils/rentalTime";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { useAuth } from "@/components/providers/AuthProvider";
import type { Vehicle } from "@/types/rental";

const CITIES = [
  { name: "TP. Hồ Chí Minh", image: "/home/ho-chi-minh.jpg" },
  { name: "Hà Nội", image: "/home/ha-noi.jpg" },
  { name: "Đà Nẵng", image: "/home/da-nang.jpg" },
];
const HOME_PREVIEW_LIMIT = 6;
const RENTAL_STEPS = [
  {
    icon: CalendarDays,
    title: "Chọn xe và lịch thuê",
    description: "Xem xe còn trống, giá theo ngày và hình thức giao nhận của từng xe.",
  },
  {
    icon: ShieldCheck,
    title: "Xác minh giấy tờ và đặt cọc",
    description: "Gửi CCCD và bằng lái xe để xác minh. Sau khi được duyệt, đặt cọc để giữ lịch xe.",
  },
  {
    icon: KeyRound,
    title: "Ký hợp đồng và nhận xe",
    description: "Hai bên ký hợp đồng và xác nhận tình trạng xe khi nhận và trả.",
  },
];

export default function HomePage() {
  const router = useRouter();
  const [selectedBody, setSelectedBody] = useState<BodyType | "">("");
  const [city, setCity] = useState("");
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
      .then((vehicles) => {
        if (!controller.signal.aborted) setVehicleResult({ key: requestKey, vehicles });
      })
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
  const filters = new URLSearchParams();
  if (city) filters.set("city", city);
  if (selectedBody) filters.set("bodyType", selectedBody);
  const listingUrl = filters.size ? `/vehicles?${filters.toString()}` : "/vehicles";

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const error = pickup || ret ? rentalPeriodError(pickup, ret) : null;
    setPeriodError(error);
    if (error) return;
    const params = new URLSearchParams(filters);
    if (pickup && ret) { params.set("pickup", pickup); params.set("return", ret); }
    router.push(params.size ? `/vehicles?${params.toString()}` : "/vehicles");
  }

  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 pb-14 pt-6 sm:space-y-20 sm:pb-20 sm:pt-8">
      <section aria-labelledby="home-search-title">
        <HomeHero />

        <form
          onSubmit={handleSearch}
          className="relative z-10 mx-3 -mt-5 grid items-end gap-4 rounded-2xl border border-emerald-200 bg-[#ecf8f1] p-4 shadow-lg shadow-emerald-950/10 sm:mx-8 sm:-mt-8 sm:grid-cols-2 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.1fr)_auto]"
        >
          <div className="min-w-0 text-sm font-medium text-emerald-950">
            <label htmlFor="home-search-city">Thành phố</label>
            <div className="relative mt-1.5">
              <MapPin className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-emerald-600" aria-hidden="true" />
              <select
                id="home-search-city"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                className="h-11 w-full rounded-xl border border-emerald-200 bg-white pl-9 pr-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200"
              >
                <option value="">Tất cả khu vực</option>
                {CITIES.map(({ name }) => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
          </div>

          <label className="block min-w-0 text-sm font-medium text-emerald-950">
            Nhận xe
            <input
              type="datetime-local"
              value={pickup}
              onChange={(event) => setPickup(event.target.value)}
              className="mt-1.5 block h-11 w-full min-w-0 rounded-xl border border-emerald-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            />
          </label>

          <label className="block min-w-0 text-sm font-medium text-emerald-950">
            Trả xe
            <input
              type="datetime-local"
              value={ret}
              onChange={(event) => setRet(event.target.value)}
              className="mt-1.5 block h-11 w-full min-w-0 rounded-xl border border-emerald-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            />
          </label>

          <button
            type="submit"
            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Tìm xe
          </button>
          {periodError && <p className="text-sm text-rose-700 sm:col-span-full" role="alert">{periodError}</p>}
        </form>
      </section>

      <section aria-labelledby="home-vehicles-title" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="home-vehicles-title" className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Khám phá xe
          </h2>
          <Link href={listingUrl} className="inline-flex items-center gap-1.5 rounded text-sm font-semibold text-emerald-700 hover:underline">
            Xem danh sách xe
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={selectedBody === ""}
            onClick={() => setSelectedBody("")}
            className={`rounded-full px-3.5 py-2 text-xs font-medium transition-colors ${
              selectedBody === ""
                ? "bg-emerald-800 text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:border-emerald-300"
            }`}
          >
            Tất cả
          </button>
          {BODY_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={selectedBody === type}
              onClick={() => setSelectedBody(type)}
              className={`rounded-full px-3.5 py-2 text-xs font-medium transition-colors ${
                selectedBody === type
                  ? "bg-emerald-800 text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:border-emerald-300"
              }`}
            >
              {BODY_TYPE_LABELS[type]}
            </button>
          ))}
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
            {vehicles.slice(0, HOME_PREVIEW_LIMIT).map((vehicle) => (
              <VehicleCard key={vehicle.id} vehicle={vehicle} />
            ))}
          </div>
        )}
      </section>

      <section id="khu-vuc" aria-labelledby="home-cities-title" className="scroll-mt-6 space-y-5">
        <h2 id="home-cities-title" className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Tìm xe theo thành phố
        </h2>
        <div className="grid gap-4 min-[540px]:grid-cols-3">
          {CITIES.map(({ name, image }) => (
            <Link
              key={name}
              href={`/vehicles?${new URLSearchParams({ city: name })}`}
              className="group relative isolate flex aspect-[2/1] items-end justify-between gap-3 overflow-hidden rounded-2xl bg-slate-900 p-4 text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700 sm:aspect-[3/2] sm:p-5"
            >
              <Image
                src={image}
                alt=""
                fill
                sizes="(min-width: 1152px) 365px, (min-width: 540px) 33vw, 100vw"
                className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/15 to-transparent" />
              <span className="relative text-base font-semibold sm:text-lg">{name}</span>
              <ArrowRight className="relative h-5 w-5 shrink-0" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section id="huong-dan" aria-labelledby="home-steps-title" className="scroll-mt-6 rounded-3xl border border-slate-200 bg-white p-6 sm:p-9">
        <h2 id="home-steps-title" className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Thuê xe như thế nào?
        </h2>
        <ol className="mt-6 grid gap-6 md:grid-cols-3">
          {RENTAL_STEPS.map(({ icon: Icon, title, description }) => (
            <li key={title} className="flex gap-4 border-t border-slate-200 pt-5 md:block">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="md:mt-3">
                <h3 className="font-semibold text-slate-900">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{description}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="Lối tắt cho chủ xe và khách thuê" className="grid gap-4 sm:grid-cols-2">
        <Link
          href={user?.role === "HOST" ? "/host/vehicles" : "/register"}
          className="group flex items-center gap-4 rounded-2xl bg-[#102d26] p-5 text-white hover:bg-[#194236] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
        >
          <CarFront className="h-6 w-6 shrink-0 text-emerald-200" aria-hidden="true" />
          <div>
            <h2 className="font-semibold">Kênh chủ xe</h2>
            <p className="mt-1 text-sm text-emerald-50/85">Đăng xe cho thuê, quản lý lịch xe và theo dõi đơn đặt.</p>
          </div>
          <ArrowRight className="ml-auto h-5 w-5 shrink-0" aria-hidden="true" />
        </Link>
        <Link
          href="/bookings"
          className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 hover:border-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
        >
          <ClipboardList className="h-6 w-6 shrink-0 text-emerald-700" aria-hidden="true" />
          <div>
            <h2 className="font-semibold">Quản lý chuyến đi</h2>
            <p className="mt-1 text-sm text-slate-600">Xem đơn, ký hợp đồng và xác nhận bàn giao xe.</p>
          </div>
          <ArrowRight className="ml-auto h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
