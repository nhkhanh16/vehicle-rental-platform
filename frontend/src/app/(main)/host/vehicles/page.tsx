"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Car, Plus } from "lucide-react";
import SignInRequired from "@/components/auth/SignInRequired";
import { useAuth } from "@/components/providers/AuthProvider";
import { useBrowserStorage } from "@/components/providers/useBrowserStorage";
import { useToast } from "@/components/providers/ToastProvider";
import { getCarModels, getFeatures } from "@/services/catalogService";
import { addAvailabilityBlock, CITIES, getAvailabilityBlocks, getHostVehicles, removeAvailabilityBlock, submitHostVehicle, updateHostVehicleStatus } from "@/services/vehicleService";
import type { CarModel, Feature } from "@/types/catalog";
import type { User, Vehicle, VehicleAvailabilityBlock } from "@/types/rental";
import { DEMO_MODE } from "@/services/demoMode";
import { formatDateTime, formatVND, VEHICLE_STATUS_META } from "@/utils/format";
import { readMockImage } from "@/utils/mockImage";
import { rentalTime } from "@/utils/rentalTime";
import LocationPicker, { type SelectedLocation } from "@/components/maps/LocationPicker";

const input = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm";
const primary = "inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50";
const secondary = "rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const defaultPricing = {
  baseDailyPrice: 900000, weekendSurchargePct: 10, dailyKmLimit: 300, extraKmFee: 5000,
  overtimeHourlyFee: 80000, deliveryFeePerKm: 15000, maxDeliveryKm: 0, reservationDepositPct: 30,
};

export default function HostVehiclesPage() {
  const { user, ready } = useAuth();
  const hydrated = useBrowserStorage();
  if (!ready || !hydrated) return <p className="p-8 text-center" role="status">Đang tải xe của bạn...</p>;
  if (!user) return <SignInRequired next="/host/vehicles" />;
  if (user.role === "RENTER" && user.status === "ACTIVE") {
    return <HostEnrollment key={user.id} user={user} />;
  }
  if (user.role !== "HOST" || user.status !== "ACTIVE") {
    return <p className="p-8 text-center text-sm">Tài khoản này không có quyền truy cập mục Xe của tôi.</p>;
  }
  return <HostVehicleManager key={user.id} user={user} />;
}

function HostEnrollment({ user }: { user: User }) {
  const { becomeHost } = useAuth();
  const { showToast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    setError("");
    setSaving(true);
    try {
      await becomeHost({
        fullName: String(form.get("fullName") ?? ""),
        phone: String(form.get("phone") ?? ""),
        deliveryAddress: String(form.get("deliveryAddress") ?? ""),
      });
      showToast("Bạn đã trở thành chủ xe. Giờ bạn có thể đăng xe cho thuê.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Không thể đăng ký làm chủ xe. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-bold text-slate-900">Xe của tôi</h1>
      <section aria-labelledby="host-enrollment-title" className="mt-5 space-y-4 rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6">
        <h2 id="host-enrollment-title" className="text-lg font-semibold text-slate-900">
          {showForm ? "Thông tin đăng ký chủ xe" : "Bạn có muốn đăng ký làm chủ xe không?"}
        </h2>
        {showForm ? (
          <form onSubmit={submit} className="space-y-4">
            {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
            <fieldset disabled={saving} className="space-y-4">
              <label className="block text-sm font-medium text-slate-700">
                Họ và tên
                <input name="fullName" autoComplete="name" required maxLength={120} defaultValue={user.fullName} className={input} />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Số điện thoại
                <input name="phone" type="tel" autoComplete="tel-national" required pattern="0[0-9]{9}" maxLength={10}
                  title="10 chữ số, bắt đầu bằng 0" defaultValue={user.phone ?? ""} className={input} />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Địa chỉ liên hệ
                <input name="deliveryAddress" autoComplete="street-address" required maxLength={300}
                  defaultValue={user.deliveryAddress ?? ""} className={input} />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="submit" className={`${primary} min-h-11`}>{saving ? "Đang gửi..." : "Xác nhận đăng ký chủ xe"}</button>
                <button type="button" className={`${secondary} min-h-11`} onClick={() => { setError(""); setShowForm(false); }}>Hủy</button>
              </div>
            </fieldset>
          </form>
        ) : (
          <>
            <p className="text-sm text-slate-600">Đăng ký để đăng xe cho thuê và quản lý đơn của khách. Bạn vẫn có thể đặt thuê xe bằng tài khoản này.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={`${primary} min-h-11`} onClick={() => setShowForm(true)}>Đăng ký làm chủ xe</button>
              <Link href="/vehicles" className={`${secondary} inline-flex min-h-11 items-center`}>Tiếp tục thuê xe</Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function HostVehicleManager({ user }: { user: User }) {
  const [editing, setEditing] = useState<"new" | Vehicle | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [vehicleResult, setVehicleResult] = useState<{ version: number; vehicles: Vehicle[]; error?: string }>();

  const refresh = useCallback(() => setReloadVersion((version) => version + 1), []);

  useEffect(() => {
    let active = true;
    getHostVehicles(user)
      .then((vehicles) => {
        if (active) setVehicleResult({ version: reloadVersion, vehicles });
      })
      .catch((error: unknown) => {
        if (active) setVehicleResult({ version: reloadVersion, vehicles: [], error: error instanceof Error ? error.message : "Không tải được xe của bạn." });
      });
    return () => { active = false; };
  }, [user, reloadVersion]);

  const loading = vehicleResult?.version !== reloadVersion;
  const loadError = vehicleResult?.version === reloadVersion ? vehicleResult.error : "";
  const vehicles = vehicleResult?.version === reloadVersion ? vehicleResult.vehicles : [];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Xe của tôi</h1>
          <Link href="/bookings?view=host" className="mt-1 inline-block text-sm text-emerald-700 underline">Xem đơn khách thuê</Link>
        </div>
        {editing === null && <button type="button" className={primary} onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" /> Đăng xe mới
        </button>}
      </div>

      {editing !== null && <VehicleForm key={editing === "new" ? editing : editing.id} user={user}
        existing={editing === "new" ? undefined : editing} close={() => setEditing(null)} onSaved={refresh} />}
      {loadError && <p role="alert" className="text-sm text-rose-700">{loadError} <button type="button" className="underline" onClick={() => void refresh()}>Thử lại</button></p>}
      {loading && <p role="status" className="text-sm text-slate-600">Đang tải danh sách xe...</p>}
      {!loading && !loadError && vehicles.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">Bạn chưa có xe nào.</p>}
      <div className="space-y-4">
        {vehicles.map((vehicle) => <VehicleListing key={vehicle.id} vehicle={vehicle} user={user} onEdit={() => setEditing(vehicle)} onUpdated={refresh} />)}
      </div>
    </div>
  );
}

function VehicleForm({ user, existing, close, onSaved }: { user: User; existing?: Vehicle; close: () => void; onSaved: () => void }) {
  const { showToast } = useToast();
  const heading = useRef<HTMLHeadingElement>(null);
  const [catalog, setCatalog] = useState<{ models: CarModel[]; features: Feature[] }>();
  const [catalogError, setCatalogError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [deliveryEnabled, setDeliveryEnabled] = useState((existing?.pricing.maxDeliveryKm ?? 0) > 0);
  const [city, setCity] = useState(existing?.city ?? CITIES[0]);
  const [vehicleLocation, setVehicleLocation] = useState<SelectedLocation | null>(() =>
    existing?.lat != null && existing.lng != null
      ? { lat: existing.lat, lng: existing.lng, address: existing.addressText ?? "" }
      : null);
  const existingImages = existing?.images ?? [];
  const publicImages = existingImages.filter((image) => image.imageCategory === "EXTERIOR" || image.imageCategory === "INTERIOR");
  const cover = publicImages.find((image) => image.isPrimary) ?? publicImages[0];
  const requiresReview = !existing || existing.status === "REJECTED";

  useEffect(() => {
    heading.current?.focus();
  }, []);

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
    if (!vehicleLocation || !vehicleLocation.address.trim()) {
      showToast("Hãy chọn vị trí và địa chỉ xe trên bản đồ.", "error");
      return;
    }
    setSaving(true);
    try {
      const selectedPhoto = data.get("image");
      const photo = selectedPhoto instanceof File && selectedPhoto.size > 0 ? selectedPhoto : undefined;
      if (!photo && !cover) {
        showToast("Hãy chọn ảnh xe.", "error");
        return;
      }
      let images = existingImages;
      if (photo && DEMO_MODE) {
        images = [{ id: Date.now(), imageUrl: await readMockImage(photo), imageCategory: "EXTERIOR", isPrimary: true, sortOrder: 0 }];
      } else if (photo && cover) {
        images = existingImages.filter((image) => image.id !== cover.id);
      }
      const selected = new Set(data.getAll("feature").map(Number));
      const saved = await submitHostVehicle(user, {
        modelId: model.id, brandName: model.brandName, modelName: model.modelName, bodyType: model.bodyType,
        seats: model.seats, transmission: model.transmission, fuelType: model.fuelType,
        licensePlate: String(data.get("plate")), manufactureYear: Number(data.get("year")), color: String(data.get("color")),
        city: String(data.get("city")), district: String(data.get("district")), addressText: vehicleLocation.address.trim(),
        currentOdo: Number(data.get("odo")), description: String(data.get("description")), images,
        featureNames: catalog?.features.filter((feature) => selected.has(feature.id)).map((feature) => feature.name) ?? [],
        featureIds: [...selected],
        lat: vehicleLocation.lat,
        lng: vehicleLocation.lng,
        pricing: {
          ...(existing?.pricing ?? defaultPricing),
          baseDailyPrice: Number(data.get("price")),
          deliveryFeePerKm: deliveryEnabled ? Number(data.get("deliveryFeePerKm")) : 0,
          maxDeliveryKm: deliveryEnabled ? Number(data.get("maxDeliveryKm")) : 0,
        },
      }, existing, DEMO_MODE ? undefined : photo);
      showToast(saved.status === "PENDING" ? "Đã lưu hồ sơ xe chờ duyệt." : "Đã lưu thông tin xe và giá thuê.");
      close();
      onSaved();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không thể lưu hồ sơ xe.", "error");
    } finally {
      setSaving(false);
    }
  }

  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
    <h2 ref={heading} tabIndex={-1} className="scroll-mt-20 font-bold">
      {existing ? "Chỉnh sửa thông tin và giá thuê" : "Đăng ký xe cho thuê"}
    </h2>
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
          <label>Thành phố<select name="city" className={input} value={city} onChange={(event) => setCity(event.target.value)} required>
            {CITIES.map((cityName) => <option key={cityName}>{cityName}</option>)}
          </select></label>
          <label>Quận / huyện<input name="district" className={input} defaultValue={existing?.district} maxLength={80} required /></label>
          <label className="sm:col-span-2 lg:col-span-3">Mô tả xe<textarea name="description" className={input} defaultValue={existing?.description} rows={3} maxLength={1000} /></label>
          <label className="min-w-0 sm:col-span-2 lg:col-span-3">
            Ảnh đại diện {cover && "(để trống nếu giữ ảnh hiện tại)"}
            <input name="image" className={input} type="file" accept={DEMO_MODE ? "image/jpeg,image/png,image/webp" : "image/jpeg,image/png"} required={!cover} aria-describedby="vehicle-photo-hint" />
            <span id="vehicle-photo-hint" className="mt-1 block text-xs text-slate-600">
              {DEMO_MODE ? "JPG, PNG hoặc WebP" : "JPG hoặc PNG"}, tối đa 8 MB.
            </span>
          </label>
        </fieldset>
        <LocationPicker
          label="Vị trí xe và điểm nhận xe"
          city={city}
          value={vehicleLocation}
          onChange={setVehicleLocation}
        />
        <fieldset disabled={saving} className="space-y-3 rounded-xl border border-slate-200 p-4 text-sm">
          <legend className="px-1 font-medium">Giao xe tận nơi</legend>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={deliveryEnabled}
              onChange={(event) => setDeliveryEnabled(event.target.checked)}
              className="mt-1"
            />
            <span>Cho phép khách thuê chọn giao xe trong bán kính do bạn quy định.</span>
          </label>
          {deliveryEnabled && <div className="grid gap-3 sm:grid-cols-2">
            <label>Bán kính giao tối đa (km)
              <input name="maxDeliveryKm" className={input} type="number" min={1} max={100}
                defaultValue={existing?.pricing.maxDeliveryKm || 15} required />
            </label>
            <label>Phí giao mỗi km (₫)
              <input name="deliveryFeePerKm" className={input} type="number" min={0}
                defaultValue={existing?.pricing.deliveryFeePerKm ?? defaultPricing.deliveryFeePerKm} required />
            </label>
          </div>}
        </fieldset>
        {catalog.features.length > 0 && <fieldset disabled={saving} className="space-y-2 text-sm">
          <legend className="font-medium">Tiện nghi trên xe</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {catalog.features.map((feature) => <label key={feature.id} className="flex items-center gap-1.5">
              <input type="checkbox" name="feature" value={feature.id} defaultChecked={existing?.featureNames.includes(feature.name)} />{feature.name}
            </label>)}
          </div>
        </fieldset>}
        <button type="submit" className={primary} disabled={saving || catalog.models.length === 0}>
          {saving ? "Đang lưu..." : requiresReview ? "Gửi duyệt" : "Lưu thay đổi"}
        </button>
        {catalog.models.length === 0 && <p className="text-sm text-slate-600">Danh mục chưa có dòng xe để chọn.</p>}
      </form>
    )}
    <button type="button" disabled={saving} className={secondary} onClick={close}>Đóng biểu mẫu</button>
  </section>;
}

function VehicleListing({ vehicle, user, onEdit, onUpdated }: { vehicle: Vehicle; user: User; onEdit: () => void; onUpdated: () => void }) {
  const { showToast } = useToast();
  const [showSchedule, setShowSchedule] = useState(false);
  const [working, setWorking] = useState(false);
  const [blocks, setBlocks] = useState<VehicleAvailabilityBlock[]>(vehicle.availabilityBlocks ?? []);
  const [blocksError, setBlocksError] = useState("");
  const [blockReloadVersion, setBlockReloadVersion] = useState(0);
  const [now] = useState(() => Date.now());
  const status = VEHICLE_STATUS_META[vehicle.status];
  const activeBlocks = blocks.filter((block) => rentalTime(block.end) > now);
  const publicImages = vehicle.images.filter((image) => image.imageCategory === "EXTERIOR" || image.imageCategory === "INTERIOR");
  const cover = publicImages.find((image) => image.isPrimary) ?? publicImages[0];

  useEffect(() => {
    if (!showSchedule) return;
    let active = true;
    getAvailabilityBlocks(user, vehicle.id)
      .then((result) => {
        if (active) {
          setBlocks(result);
          setBlocksError("");
        }
      })
      .catch((error: unknown) => {
        if (active) setBlocksError(error instanceof Error ? error.message : "Không tải được lịch xe.");
      });
    return () => { active = false; };
  }, [showSchedule, user, vehicle.id, blockReloadVersion]);

  async function run(action: () => Promise<unknown>, label: string) {
    if (working) return;
    setWorking(true);
    try {
      await action();
      showToast(label);
      await onUpdated();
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
      setBlockReloadVersion((version) => version + 1);
    }, "Đã khóa lịch cho thuê.");
  }

  return <article className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {cover && <Image unoptimized src={cover.imageUrl} alt={`${vehicle.brandName} ${vehicle.modelName}`} width={96} height={64} className="h-16 w-24 rounded-lg object-cover" />}
        <div>
          <h2 className="flex items-center gap-2 font-bold"><Car className="h-4 w-4" />{vehicle.brandName} {vehicle.modelName}</h2>
          <p className="mt-1 text-sm text-slate-600">{vehicle.licensePlate ?? "Chưa có biển số"} · {formatVND(vehicle.pricing.baseDailyPrice)}/ngày</p>
        </div>
      </div>
      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${status.className}`}>{status.label}</span>
    </div>
    {vehicle.rejectionReason && <p className="text-sm text-rose-700">Lý do từ chối: {vehicle.rejectionReason}</p>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className={secondary} disabled={working} onClick={onEdit}>Sửa xe và giá</button>
      {vehicle.status === "ACTIVE" && <>
        <Link href={`/vehicles/${vehicle.id}`} className={secondary}>Xem trang công khai</Link>
        <button type="button" className={secondary} aria-expanded={showSchedule} onClick={() => setShowSchedule(!showSchedule)}>Lịch cho thuê</button>
        <button type="button" className={secondary} disabled={working} onClick={() => run(() => updateHostVehicleStatus(user, vehicle.id, "MAINTENANCE"), "Đã chuyển xe sang bảo trì.")}>Chuyển bảo trì</button>
        <button type="button" className={secondary} disabled={working} onClick={() => run(() => updateHostVehicleStatus(user, vehicle.id, "INACTIVE"), "Đã tạm dừng cho thuê xe.")}>Tạm dừng cho thuê</button>
      </>}
      {["MAINTENANCE", "INACTIVE"].includes(vehicle.status) &&
        <button type="button" className={primary} disabled={working} onClick={() => run(() => updateHostVehicleStatus(user, vehicle.id, "ACTIVE"), "Xe đã mở lại cho thuê.")}>Mở lại cho thuê</button>}
    </div>
    {showSchedule && vehicle.status === "ACTIVE" && <section className="space-y-3 border-t border-slate-200 pt-3">
      <h3 className="text-sm font-semibold">Khóa lịch cho thuê theo giờ Việt Nam</h3>
      <form onSubmit={submitBlock} className="grid items-end gap-3 text-sm sm:grid-cols-[1fr_1fr_auto]">
        <label>Bắt đầu<input name="start" type="datetime-local" className={input} required /></label>
        <label>Kết thúc<input name="end" type="datetime-local" className={input} required /></label>
        <button type="submit" className={primary} disabled={working}>Khóa lịch</button>
      </form>
      {blocksError && <p className="text-sm text-rose-700" role="alert">{blocksError}</p>}
      {activeBlocks.length === 0 && <p className="text-sm text-slate-600">Chưa có khoảng thời gian khóa.</p>}
      {activeBlocks.map((block) => <div key={block.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-2 text-sm">
        <span>{formatDateTime(block.start)} → {formatDateTime(block.end)}</span>
        {(DEMO_MODE || block.reason === "HOST_MANUAL") && <button type="button" className="font-medium text-emerald-700 underline disabled:opacity-50" disabled={working}
          onClick={() => void run(async () => {
            await removeAvailabilityBlock(user, vehicle.id, block.id);
            setBlockReloadVersion((version) => version + 1);
          }, "Đã mở lại khoảng thời gian.")}>Mở lịch</button>}
      </div>)}
    </section>}
  </article>;
}
