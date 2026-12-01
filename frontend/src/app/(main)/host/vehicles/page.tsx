"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Car, Plus } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import {
  createHostVehicle,
  getAllVehicles,
  updateVehicleStatus,
} from "@/services/vehicleService";
import {
  BODY_TYPES,
  BodyType,
  FUEL_TYPES,
  FuelType,
  TRANSMISSION_TYPES,
  TransmissionType,
} from "@/types/catalog";
import { User, Vehicle, VehicleStatus } from "@/types/rental";
import {
  BODY_TYPE_LABELS,
  FUEL_TYPE_LABELS,
  TRANSMISSION_LABELS,
  VEHICLE_STATUS_META,
  formatVND,
} from "@/utils/format";

export default function HostVehiclesPage() {
  const { user, ready } = useAuth();

  if (!ready) return <p className="p-8 text-center text-sm" role="status">Đang kiểm tra tài khoản...</p>;
  if (!user) {
    return (
      <p className="p-8 text-center text-sm">
        Vui lòng <Link className="font-medium underline" href="/login">đăng nhập</Link> để quản lý xe.
      </p>
    );
  }
  if (user.role !== "HOST") {
    return <p className="p-8 text-center text-sm">Trang này dành cho tài khoản chủ xe.</p>;
  }
  return <HostVehicleManager key={user.id} user={user} />;
}

function HostVehicleManager({ user }: { user: User }) {
  const { showToast } = useToast();
  const [vehicles, setVehicles] = useState<Vehicle[]>(() =>
    getAllVehicles().filter((vehicle) => vehicle.hostId === user.id)
  );
  const [showForm, setShowForm] = useState(false);

  const [brandName, setBrandName] = useState("Honda");
  const [modelName, setModelName] = useState("City RS");
  const [bodyType, setBodyType] = useState<BodyType>("SEDAN");
  const [seats, setSeats] = useState(5);
  const [transmission, setTransmission] = useState<TransmissionType>("AUTO");
  const [fuelType, setFuelType] = useState<FuelType>("GASOLINE");
  const [licensePlate, setLicensePlate] = useState("");
  const [manufactureYear, setManufactureYear] = useState(2024);
  const [color, setColor] = useState("Trắng");
  const [city, setCity] = useState("TP. Hồ Chí Minh");
  const [district, setDistrict] = useState("Quận 1");
  const [addressText, setAddressText] = useState("");
  const [baseDailyPrice, setBaseDailyPrice] = useState(900000);
  const [description, setDescription] = useState("");

  function refresh() {
    setVehicles(getAllVehicles().filter((vehicle) => vehicle.hostId === user.id));
  }

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    createHostVehicle({
      hostId: user.id,
      hostName: user.fullName,
      hostReputation: user.reputationScore,
      modelId: 1,
      brandName,
      modelName,
      bodyType,
      seats,
      transmission,
      fuelType,
      licensePlate,
      manufactureYear,
      color,
      description: description || "Xe gia đình sạch đẹp, bảo dưỡng định kỳ.",
      addressText: addressText || "Trung tâm thành phố",
      district,
      city,
      currentOdo: 5000,
      images: [
        {
          id: Date.now(),
          imageUrl:
            "https://images.unsplash.com/photo-1550355291-bbee04a92027?w=900&auto=format&fit=crop",
          imageCategory: "EXTERIOR",
          isPrimary: true,
          sortOrder: 1,
        },
      ],
      featureNames: ["Định vị GPS", "Camera lùi", "Bluetooth"],
      pricing: {
        baseDailyPrice,
        weekendSurchargePct: 10,
        dailyKmLimit: 300,
        extraKmFee: 5000,
        overtimeHourlyFee: 80000,
        deliveryFeePerKm: 15000,
        maxDeliveryKm: 15,
        reservationDepositPct: 30,
      },
    });
    setShowForm(false);
    setLicensePlate("");
    showToast("Đã gửi hồ sơ xe mới chờ kiểm duyệt.");
    refresh();
  }

  function handleStatusChange(id: number, status: VehicleStatus) {
    updateVehicleStatus(id, status);
    showToast("Đã cập nhật trạng thái xe.");
    refresh();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Quản lý xe cho thuê
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Đăng ký xe mới, thiết lập giá thuê và cập nhật trạng thái hoạt động.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500"
        >
          <Plus className="h-4 w-4" />
          <span>{showForm ? "Đóng form" : "Đăng xe mới"}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-slate-200 bg-white p-5"
        >
          <h2 className="mb-4 text-base font-bold text-slate-900">
            Thông tin xe đăng ký
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Hãng xe *
              </label>
              <input
                type="text"
                required
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Dòng xe *
              </label>
              <input
                type="text"
                required
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Biển số *
              </label>
              <input
                type="text"
                required
                placeholder="51K-999.99"
                value={licensePlate}
                onChange={(e) => setLicensePlate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Kiểu dáng
              </label>
              <select
                value={bodyType}
                onChange={(e) => setBodyType(e.target.value as BodyType)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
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
                  setTransmission(e.target.value as TransmissionType)
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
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
                onChange={(e) => setFuelType(e.target.value as FuelType)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {FUEL_TYPES.map((f) => (
                  <option key={f} value={f}>
                    {FUEL_TYPE_LABELS[f]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Số chỗ
              </label>
              <input
                type="number"
                min={2}
                max={16}
                value={seats}
                onChange={(e) => setSeats(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Năm SX &amp; Màu
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={manufactureYear}
                  onChange={(e) => setManufactureYear(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-2 py-2 text-sm"
                />
                <input
                  type="text"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-2 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Giá thuê / ngày (VND)
              </label>
              <input
                type="number"
                step={50000}
                value={baseDailyPrice}
                onChange={(e) => setBaseDailyPrice(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Thành phố
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Quận / Huyện
              </label>
              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Địa chỉ nhận xe
              </label>
              <input
                type="text"
                placeholder="123 Lê Lợi"
                value={addressText}
                onChange={(e) => setAddressText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Mô tả xe
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            className="mt-4 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
          >
            Gửi yêu cầu duyệt xe
          </button>
        </form>
      )}

      <div className="space-y-3">
        {vehicles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Car className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm text-slate-500">
              Bạn chưa có xe nào. Nhấn &ldquo;Đăng xe mới&rdquo; để bắt đầu.
            </p>
          </div>
        ) : (
          vehicles.map((v) => {
            const meta = VEHICLE_STATUS_META[v.status];
            return (
              <div
                key={v.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={v.images[0]?.imageUrl}
                    alt={v.modelName}
                    className="h-20 w-28 rounded-xl object-cover"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/vehicles/${v.id}`}
                        className="font-bold text-slate-900 hover:text-emerald-600"
                      >
                        {v.brandName} {v.modelName} {v.manufactureYear}
                      </Link>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Biển số: {v.licensePlate} • {v.district}, {v.city}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-emerald-600">
                      {formatVND(v.pricing.baseDailyPrice)} / ngày
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {v.status === "ACTIVE" && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(v.id, "MAINTENANCE")}
                      className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Chuyển bảo trì
                    </button>
                  )}
                  {(v.status === "MAINTENANCE" || v.status === "INACTIVE") && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(v.id, "ACTIVE")}
                      className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                    >
                      Mở cho thuê
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
