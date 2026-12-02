"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Car, Plus } from "lucide-react";
import SignInRequired from "@/components/auth/SignInRequired";
import { useAuth } from "@/components/providers/AuthProvider";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { useToast } from "@/components/providers/ToastProvider";
import { getCarModels, getFeatures } from "@/services/catalogService";
import { addAvailabilityBlock, CITIES, getAllVehicles, removeAvailabilityBlock, submitHostVehicle, updateHostVehicleStatus } from "@/services/vehicleService";
import type { CarModel, Feature } from "@/types/catalog";
import type { User, Vehicle } from "@/types/rental";
import { formatDateTime, formatVND, VEHICLE_STATUS_META } from "@/utils/format";
import { readMockImage } from "@/utils/mockImage";
import { rentalTime } from "@/utils/rentalTime";

const input = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm";
const primary = "inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50";
const secondary = "rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const defaultPricing = {
  baseDailyPrice: 900000, weekendSurchargePct: 10, dailyKmLimit: 300, extraKmFee: 5000,
  overtimeHourlyFee: 80000, deliveryFeePerKm: 15000, maxDeliveryKm: 15, reservationDepositPct: 30,
};

export default function HostVehiclesPage() {
  const { user, ready } = useAuth();
  const hydrated = useBrowserStorage();
  if (!ready || !hydrated) return <p className="p-8 text-center" role="status">Đang tải xe của bạn...</p>;
  if (!user) return <SignInRequired next="/host/vehicles" />;
  if (user.role !== "HOST" || user.status !== "ACTIVE") {
    return <p className="p-8 text-center text-sm">Trang này dành cho tài khoản chủ xe.</p>;
  }
  return <HostVehicleManager key={user.id} user={user} />;
}

function HostVehicleManager({ user }: { user: User }) {
  const [editing, setEditing] = useState<"new" | number | null>(null);
  const vehicles = getAllVehicles().filter((vehicle) => vehicle.hostId === user.id);
  const existing = vehicles.find((vehicle) => vehicle.id === editing);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản lý xe cho thuê</h1>
          <Link href="/bookings" className="mt-1 inline-block text-sm text-emerald-700 underline">Xem đơn thuê xe của tôi</Link>
        </div>
        {editing === null && <button type="button" className={primary} onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" /> Đăng xe mới
        </button>}
      </div>

      {editing !== null && <VehicleForm key={editing} user={user} existing={existing} close={() => setEditing(null)} />}
      {vehicles.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">Bạn chưa có xe nào.</p>}
      <div className="space-y-4">
        {vehicles.map((vehicle) => <VehicleListing key={vehicle.id} vehicle={vehicle} user={user} onEdit={() => setEditing(vehicle.id)} />)}
      </div>
    </div>
  );
}

function VehicleForm({ user, existing, close }: { user: User; existing?: Vehicle; close: () => void }) {
  const { showToast } = useToast();
  const [catalog, setCatalog] = useState<{ models: CarModel[]; features: Feature[] }>();
  const [catalogError, setCatalogError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([getCarModels(), getFeatures()]).then(([models, features]) => {
      if (active) setCatalog({ models, features });
    }).catch((error: unknown) => {
      if (active) setCatalogError(error instanceof Error ? error.message : "Không tải được danh mục.");
    });
    return () => { active = false; };
  }, [attempt]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(event.currentTarget);
    const model = catalog?.models.find((item) => item.id === Number(data.get("model")));
    if (!model) { showToast("Hãy chọn dòng xe.", "error"); return; }
    setSaving(true);
    try {
      const image = data.get("image") as File | null;
      const images = image?.size || !existing?.images.length
        ? [{ id: Date.now(), imageUrl: await readMockImage(image), imageCategory: "EXTERIOR" as const, isPrimary: true, sortOrder: 1 }]
        : existing.images;
      const selected = new Set(data.getAll("feature").map(Number));
      await submitHostVehicle(user, {
        modelId: model.id, brandName: model.brandName, modelName: model.modelName, bodyType: model.bodyType,
        seats: model.seats, transmission: model.transmission, fuelType: model.fuelType,
        licensePlate: String(data.get("plate")), manufactureYear: Number(data.get("year")), color: String(data.get("color")),
        city: String(data.get("city")), district: String(data.get("district")), addressText: String(data.get("address")),
        currentOdo: Number(data.get("odo")), description: String(data.get("description")), images,
        featureNames: catalog?.features.filter((feature) => selected.has(feature.id)).map((feature) => feature.name) ?? [],
        pricing: { ...(existing?.pricing ?? defaultPricing), baseDailyPrice: Number(data.get("price")) },
      }, existing?.id);
      showToast("Đã gửi hồ sơ xe chờ duyệt.");
      close();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không thể lưu hồ sơ xe.", "error");
    } finally {
      setSaving(false);
    }
  }

  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
    <h2 className="font-bold">{existing ? "Chỉnh sửa và gửi lại hồ sơ" : "Đăng ký xe cho thuê"}</h2>
    {catalogError ? <div className="space-y-2 text-sm">
      <p className="text-rose-700" role="alert">{catalogError}</p>
      <button type="button" className={secondary} onClick={() => { setCatalogError(""); setAttempt((value) => value + 1); }}>Thử lại</button>
    </div> : !catalog ? <p role="status" className="text-sm text-slate-600">Đang tải dòng xe và tiện nghi...</p> : (
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={saving} className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <label>Dòng xe<select name="model" defaultValue={existing?.modelId ?? ""} className={input} required>
            <option value="">Chọn dòng xe</option>
            {catalog.models.map((model) => <option key={model.id} value={model.id}>{model.brandName} {model.modelName} · {model.seats} chỗ</option>)}
          </select></label>
          <label>Biển số<input name="plate" className={input} defaultValue={existing?.licensePlate} placeholder="51K-999.99" maxLength={16} required /></label>
          <label>Năm sản xuất<input name="year" className={input} type="number" min={1990} max={new Date().getFullYear()} defaultValue={existing?.manufactureYear} required /></label>
          <label>Màu xe<input name="color" className={input} defaultValue={existing?.color} maxLength={40} required /></label>
          <label>Số km đã đi<input name="odo" className={input} type="number" min={0} defaultValue={existing?.currentOdo} required /></label>
          <label>Giá thuê mỗi ngày (₫)<input name="price" className={input} type="number" min={1} defaultValue={existing?.pricing.baseDailyPrice} required /></label>
          <label>Thành phố<select name="city" className={input} defaultValue={existing?.city} required>
            {CITIES.map((city) => <option key={city}>{city}</option>)}
          </select></label>
          <label>Quận / huyện<input name="district" className={input} defaultValue={existing?.district} maxLength={80} required /></label>
          <label>Địa chỉ nhận xe<input name="address" className={input} defaultValue={existing?.addressText} maxLength={160} required /></label>
          <label className="sm:col-span-2 lg:col-span-3">Mô tả xe<textarea name="description" className={input} defaultValue={existing?.description} rows={3} maxLength={1000} /></label>
          <label className="min-w-0 sm:col-span-2 lg:col-span-3">Ảnh xe {existing?.images.length ? "(tùy chọn nếu giữ ảnh cũ)" : ""}
            <input name="image" className={input} type="file" accept="image/jpeg,image/png,image/webp" required={!existing?.images.length} />
          </label>
        </fieldset>
        {catalog.features.length > 0 && <fieldset disabled={saving} className="space-y-2 text-sm">
          <legend className="font-medium">Tiện nghi trên xe</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {catalog.features.map((feature) => <label key={feature.id} className="flex items-center gap-1.5">
              <input type="checkbox" name="feature" value={feature.id} defaultChecked={existing?.featureNames.includes(feature.name)} />{feature.name}
            </label>)}
          </div>
        </fieldset>}
        <button type="submit" className={primary} disabled={saving || catalog.models.length === 0}>{saving ? "Đang gửi..." : "Gửi duyệt"}</button>
        {catalog.models.length === 0 && <p className="text-sm text-slate-600">Danh mục chưa có dòng xe để chọn.</p>}
      </form>
    )}
    <button type="button" disabled={saving} className={secondary} onClick={close}>Đóng biểu mẫu</button>
  </section>;
}

function VehicleListing({ vehicle, user, onEdit }: { vehicle: Vehicle; user: User; onEdit: () => void }) {
  const { showToast } = useToast();
  const [showSchedule, setShowSchedule] = useState(false);
  const [working, setWorking] = useState(false);
  const [now] = useState(() => Date.now());
  const status = VEHICLE_STATUS_META[vehicle.status];
  const blocks = (vehicle.availabilityBlocks ?? []).filter((block) => rentalTime(block.end) > now);

  async function run(action: () => Promise<unknown>, label: string) {
    if (working) return;
    setWorking(true);
    try {
      await action();
      showToast(label);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không thể cập nhật xe.", "error");
    } finally {
      setWorking(false);
    }
  }

  function submitBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void run(async () => {
      await addAvailabilityBlock(user, vehicle.id, String(data.get("start")), String(data.get("end")));
      form.reset();
    }, "Đã khóa lịch cho thuê.");
  }

  return <article className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 font-bold"><Car className="h-4 w-4" />{vehicle.brandName} {vehicle.modelName}</h2>
        <p className="mt-1 text-sm text-slate-600">{vehicle.licensePlate} · {formatVND(vehicle.pricing.baseDailyPrice)}/ngày</p>
      </div>
      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${status.className}`}>{status.label}</span>
    </div>
    {vehicle.rejectionReason && <p className="text-sm text-rose-700">Lý do từ chối: {vehicle.rejectionReason}</p>}
    <div className="flex flex-wrap gap-2">
      {vehicle.status === "ACTIVE" && <>
        <Link href={`/vehicles/${vehicle.id}`} className={secondary}>Xem trang công khai</Link>
        <button type="button" className={secondary} aria-expanded={showSchedule} onClick={() => setShowSchedule(!showSchedule)}>Lịch cho thuê</button>
        <button type="button" className={secondary} disabled={working} onClick={() => run(() => updateHostVehicleStatus(user, vehicle.id, "MAINTENANCE"), "Đã chuyển xe sang bảo trì.")}>Chuyển bảo trì</button>
      </>}
      {["MAINTENANCE", "INACTIVE"].includes(vehicle.status) &&
        <button type="button" className={primary} disabled={working} onClick={() => run(() => updateHostVehicleStatus(user, vehicle.id, "ACTIVE"), "Xe đã mở lại cho thuê.")}>Mở lại cho thuê</button>}
      {vehicle.status === "REJECTED" && <button type="button" className={secondary} onClick={onEdit}>Sửa hồ sơ</button>}
    </div>
    {showSchedule && vehicle.status === "ACTIVE" && <section className="space-y-3 border-t border-slate-200 pt-3">
      <h3 className="text-sm font-semibold">Khóa lịch cho thuê theo giờ Việt Nam</h3>
      <form onSubmit={submitBlock} className="grid items-end gap-3 text-sm sm:grid-cols-[1fr_1fr_auto]">
        <label>Bắt đầu<input name="start" type="datetime-local" className={input} required /></label>
        <label>Kết thúc<input name="end" type="datetime-local" className={input} required /></label>
        <button type="submit" className={primary} disabled={working}>Khóa lịch</button>
      </form>
      {blocks.length === 0 && <p className="text-sm text-slate-600">Chưa có khoảng thời gian khóa.</p>}
      {blocks.map((block) => <div key={block.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-2 text-sm">
        <span>{formatDateTime(block.start)} → {formatDateTime(block.end)}</span>
        <button type="button" className="font-medium text-emerald-700 underline disabled:opacity-50" disabled={working}
          onClick={() => run(() => removeAvailabilityBlock(user, vehicle.id, block.id), "Đã mở lại khoảng thời gian.")}>Mở lịch</button>
      </div>)}
    </section>}
  </article>;
}
