import { SEED_VEHICLES } from "@/data/seed";
import type { BodyType, FuelType, TransmissionType } from "@/types/catalog";
import type { User, Vehicle, VehicleAvailabilityBlock, VehicleImage, VehiclePricingRule } from "@/types/rental";
import { rentalPeriodError } from "@/utils/rentalTime";
import { ApiError, apiRequest } from "./apiClient";
import { DEMO_MODE } from "./demoMode";
import { loadFromStorage, saveToStorage, withMockStorageLock } from "./storage";

const VEHICLES_KEY = "goride_vehicles";
const VEHICLE_IMAGE_API = "/api/v1/vehicles/images/";
const VEHICLE_IMAGE_PROXY = "/api/backend/vehicles/images/";
export const CITIES = ["TP. Hồ Chí Minh", "Hà Nội", "Đà Nẵng"];

export interface VehicleFilter {
  city?: string;
  query?: string;
  bodyType?: BodyType | "";
  transmission?: TransmissionType | "";
  fuelType?: FuelType | "";
  minSeats?: number;
}

interface VehicleApiDto {
  id: number;
  hostId: number;
  hostName: string;
  hostReputation: number;
  modelId: number;
  brandName: string;
  modelName: string;
  bodyType: BodyType;
  seats: number;
  transmission: TransmissionType;
  fuelType: FuelType;
  licensePlate?: string | null;
  manufactureYear: number;
  color: string;
  description: string;
  lat?: number | null;
  lng?: number | null;
  addressText?: string | null;
  district: string;
  city: string;
  currentOdo: number;
  status: Vehicle["status"];
  rejectionReason?: string | null;
  images?: (Omit<VehicleImage, "isPrimary"> & { primary?: boolean; isPrimary?: boolean })[] | null;
  features?: { id: number; name: string }[] | null;
  pricing?: VehiclePricingRule | null;
}

interface VehicleBlockApiDto {
  id: number;
  startTime: string;
  endTime: string;
  reason: string;
}

function mapVehicle(dto: VehicleApiDto): Vehicle {
  if (!dto.pricing) throw new Error("Phản hồi xe không có bảng giá hợp lệ.");
  return {
    id: dto.id,
    hostId: dto.hostId,
    hostName: dto.hostName,
    hostReputation: dto.hostReputation,
    modelId: dto.modelId,
    brandName: dto.brandName,
    modelName: dto.modelName,
    bodyType: dto.bodyType,
    seats: dto.seats,
    transmission: dto.transmission,
    fuelType: dto.fuelType,
    licensePlate: dto.licensePlate ?? undefined,
    manufactureYear: dto.manufactureYear,
    color: dto.color,
    description: dto.description,
    lat: dto.lat ?? undefined,
    lng: dto.lng ?? undefined,
    addressText: dto.addressText ?? undefined,
    district: dto.district,
    city: dto.city,
    currentOdo: dto.currentOdo,
    status: dto.status,
    rejectionReason: dto.rejectionReason ?? undefined,
    images: (dto.images ?? []).map(({ imageUrl, primary, isPrimary, ...image }) => ({
      ...image,
      imageUrl: imageUrl.startsWith(VEHICLE_IMAGE_API)
        ? VEHICLE_IMAGE_PROXY + imageUrl.slice(VEHICLE_IMAGE_API.length)
        : imageUrl,
      isPrimary: isPrimary ?? primary ?? false,
    })),
    featureNames: (dto.features ?? []).map((feature) => feature.name),
    pricing: dto.pricing,
  };
}

const sampleVehicles = DEMO_MODE ? SEED_VEHICLES : [];

export function getAllVehicles(): Vehicle[] {
  return DEMO_MODE ? loadFromStorage(VEHICLES_KEY, sampleVehicles) : [];
}

function normalizeSearch(value: string) {
  return value.trim().toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/g, "d");
}

export async function searchActiveVehicles(filter: VehicleFilter, signal?: AbortSignal): Promise<Vehicle[]> {
  if (DEMO_MODE) {
    const query = normalizeSearch(filter.query ?? "");
    return getAllVehicles().filter((vehicle) =>
      vehicle.status === "ACTIVE" &&
      (!filter.city || vehicle.city === filter.city) &&
      normalizeSearch(`${vehicle.brandName} ${vehicle.modelName} ${vehicle.district} ${vehicle.city}`).includes(query) &&
      (!filter.bodyType || vehicle.bodyType === filter.bodyType) &&
      (!filter.transmission || vehicle.transmission === filter.transmission) &&
      (!filter.fuelType || vehicle.fuelType === filter.fuelType) &&
      (!filter.minSeats || vehicle.seats >= filter.minSeats)
    );
  }

  const params = new URLSearchParams();
  if (filter.city) params.set("city", filter.city);
  if (filter.query?.trim()) params.set("query", filter.query.trim());
  if (filter.bodyType) params.set("bodyType", filter.bodyType);
  if (filter.transmission) params.set("transmission", filter.transmission);
  if (filter.fuelType) params.set("fuelType", filter.fuelType);
  if (filter.minSeats) params.set("minSeats", String(filter.minSeats));
  const suffix = params.size ? `?${params.toString()}` : "";
  const vehicles = await apiRequest<VehicleApiDto[]>(`/vehicles${suffix}`, { signal });
  return vehicles.map(mapVehicle);
}

export async function getVehicleById(id: number, signal?: AbortSignal): Promise<Vehicle | undefined> {
  if (DEMO_MODE) return getAllVehicles().find((vehicle) => vehicle.id === id);
  try {
    return mapVehicle(await apiRequest<VehicleApiDto>(`/vehicles/${id}`, { signal }));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return undefined;
    throw error;
  }
}

export async function filterAvailableVehicles(
  vehicles: Vehicle[],
  pickupTime: string,
  returnTime: string,
  signal?: AbortSignal,
): Promise<Vehicle[]> {
  if (DEMO_MODE) return vehicles;
  const params = new URLSearchParams({ pickupTime, returnTime });
  const availability = await Promise.all(vehicles.map((vehicle) =>
    apiRequest<{ available: boolean }>(`/vehicles/${vehicle.id}/availability?${params.toString()}`, { signal })));
  return vehicles.filter((_, index) => availability[index].available);
}

export async function getHostVehicles(user: User, signal?: AbortSignal): Promise<Vehicle[]> {
  if (DEMO_MODE) return getAllVehicles().filter((vehicle) => vehicle.hostId === user.id);
  const vehicles = await apiRequest<VehicleApiDto[]>("/host/vehicles", { signal });
  return vehicles.map(mapVehicle);
}

export async function getAdminVehicles(status?: Vehicle["status"], signal?: AbortSignal): Promise<Vehicle[]> {
  if (DEMO_MODE) return getAllVehicles().filter((vehicle) =>
    vehicle.hostId > 0 && (!status || vehicle.status === status));
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  const vehicles = await apiRequest<VehicleApiDto[]>(`/admin/vehicles${query}`, { signal });
  return vehicles.map(mapVehicle);
}

function ownedVehicle(user: User, id: number, vehicles: Vehicle[]) {
  const vehicle = vehicles.find((entry) => entry.id === id);
  if (!vehicle || user.role !== "HOST" || user.status !== "ACTIVE" || vehicle.hostId !== user.id) {
    throw new Error("Không tìm thấy xe thuộc tài khoản của bạn.");
  }
  return vehicle;
}

type VehicleForm = Pick<Vehicle, "modelId" | "brandName" | "modelName" | "bodyType" | "seats" |
  "transmission" | "fuelType" | "licensePlate" | "manufactureYear" | "color" | "description" |
  "addressText" | "district" | "city" | "currentOdo" | "images" | "featureNames" | "pricing" | "lat" | "lng"> & {
    featureIds?: number[];
  };

export async function submitHostVehicle(user: User, payload: VehicleForm, existing?: Pick<Vehicle, "id" | "licensePlate">, photo?: File): Promise<Vehicle> {
  if (user.role !== "HOST" || user.status !== "ACTIVE") throw new Error("Chỉ tài khoản chủ xe được đăng xe.");
  const plate = (payload.licensePlate ?? "").toUpperCase().replace(/[\s.-]/g, "");
  const licensePlate = payload.licensePlate?.trim();
  const id = existing?.id;
  const keepsPlate = existing !== undefined && existing.licensePlate === licensePlate;
  const address = payload.addressText?.trim() ?? "";
  if ((!keepsPlate && !/^\d{2}[A-Z]{1,2}\d{4,6}$/.test(plate)) || !licensePlate || !address ||
    !payload.district.trim() || !CITIES.includes(payload.city) || !payload.color.trim() ||
    !Number.isInteger(payload.manufactureYear) || payload.manufactureYear < 1990 ||
    payload.manufactureYear > new Date().getFullYear() || !Number.isInteger(payload.currentOdo) ||
    payload.currentOdo < 0 || !Number.isInteger(payload.pricing.baseDailyPrice) || payload.pricing.baseDailyPrice < 1 ||
    (!photo && !payload.images[0]?.imageUrl)) {
    throw new Error("Vui lòng kiểm tra biển số, thông tin, giá thuê và ảnh xe.");
  }

  if (!DEMO_MODE) {
    const lat = payload.lat;
    const lng = payload.lng;
    if (typeof lat !== "number" || typeof lng !== "number" ||
      !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new Error("Vui lòng nhập tọa độ nhận xe hợp lệ.");
    }
    if (photo && photo.size > 8 * 1024 * 1024) {
      throw new Error("Chọn ảnh JPG hoặc PNG có dung lượng tối đa 8 MB.");
    }
    if (payload.images.some(({ imageUrl }) => imageUrl.length > 500 ||
      (!imageUrl.startsWith(VEHICLE_IMAGE_PROXY) && !/^https?:\/\//i.test(imageUrl)))) {
      throw new Error("Đường dẫn ảnh xe hiện tại không hợp lệ.");
    }
    const request = {
      modelId: payload.modelId,
      licensePlate,
      manufactureYear: payload.manufactureYear,
      color: payload.color.trim(),
      description: payload.description.trim(),
      lat,
      lng,
      addressText: address,
      district: payload.district.trim(),
      city: payload.city,
      currentOdo: payload.currentOdo,
      featureIds: payload.featureIds ?? [],
      images: payload.images.map(({ imageUrl, imageCategory, isPrimary, sortOrder }) => ({
        imageUrl: imageUrl.startsWith(VEHICLE_IMAGE_PROXY)
          ? VEHICLE_IMAGE_API + imageUrl.slice(VEHICLE_IMAGE_PROXY.length)
          : imageUrl,
        imageCategory, isPrimary, sortOrder,
      })),
      pricing: payload.pricing,
    };
    const path = id === undefined ? "/host/vehicles" : `/host/vehicles/${id}`;
    const json = JSON.stringify(request);
    let body: string | FormData = json;
    if (photo) {
      const form = new FormData();
      form.set("vehicle", new Blob([json], { type: "application/json" }));
      form.set("photo", photo);
      body = form;
    }
    const saved = await apiRequest<VehicleApiDto>(path, {
      method: id === undefined ? "POST" : "PUT",
      body,
    });
    return mapVehicle(saved);
  }

  return withMockStorageLock(() => {
    const vehicles = getAllVehicles();
    const previous = id === undefined ? undefined : ownedVehicle(user, id, vehicles);
    if (vehicles.some((vehicle) => vehicle.id !== id && vehicle.licensePlate?.toUpperCase().replace(/[\s.-]/g, "") === plate)) {
      throw new Error("Biển số xe đã được đăng ký.");
    }
    const vehicle: Vehicle = {
      ...previous, ...payload,
      id: previous?.id ?? vehicles.reduce((next, entry) => Math.max(next, entry.id + 1), Date.now()),
      hostId: user.id, hostName: user.fullName, hostReputation: user.reputationScore,
      licensePlate: licensePlate.toUpperCase(), city: payload.city,
      addressText: address, district: payload.district.trim(),
      color: payload.color.trim(), description: payload.description.trim(),
      status: !previous || previous.status === "REJECTED" ? "PENDING" : previous.status,
      rejectionReason: undefined,
      ratingAvg: previous?.ratingAvg ?? 0, tripCount: previous?.tripCount ?? 0,
    };
    saveToStorage(VEHICLES_KEY, [vehicle, ...vehicles.filter((entry) => entry.id !== id)]);
    return vehicle;
  });
}

export async function reviewVehicle(user: User, id: number, status: "ACTIVE" | "REJECTED", reason?: string) {
  if (!["ADMIN", "STAFF"].includes(user.role) || user.status !== "ACTIVE") throw new Error("Bạn không có quyền duyệt xe.");
  if (status === "REJECTED" && !reason?.trim()) throw new Error("Vui lòng nhập lý do từ chối.");
  if (!DEMO_MODE) {
    return apiRequest<VehicleApiDto>(`/admin/vehicles/${id}/review`, {
      method: "PATCH",
      body: JSON.stringify({ status, rejectionReason: reason?.trim() }),
    }).then(mapVehicle);
  }
  return withMockStorageLock(() => {
    const vehicles = getAllVehicles();
    if (!vehicles.some((entry) => entry.id === id && entry.status === "PENDING")) throw new Error("Xe không còn chờ duyệt.");
    saveToStorage(VEHICLES_KEY, vehicles.map((entry) => entry.id === id ? { ...entry, status,
      rejectionReason: status === "REJECTED" ? reason?.trim() : undefined } : entry));
  });
}

export async function updateHostVehicleStatus(user: User, id: number, status: "ACTIVE" | "MAINTENANCE" | "INACTIVE") {
  if (!DEMO_MODE) {
    return apiRequest<VehicleApiDto>(`/host/vehicles/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }).then(mapVehicle);
  }
  const { isVehicleReserved } = await import("./bookingService");
  return withMockStorageLock(() => {
    const vehicles = getAllVehicles();
    const vehicle = ownedVehicle(user, id, vehicles);
    if ((status === "ACTIVE" && !["MAINTENANCE", "INACTIVE"].includes(vehicle.status)) ||
      (status !== "ACTIVE" && vehicle.status !== "ACTIVE")) {
      throw new Error("Xe chưa được duyệt hoặc không thể chuyển sang trạng thái này.");
    }
    if (status !== "ACTIVE" && isVehicleReserved(id)) throw new Error("Xe đang có lịch thuê. Bạn có thể khóa một khoảng trống trong lịch.");
    saveToStorage(VEHICLES_KEY, vehicles.map((entry) => entry.id === id ? { ...entry, status } : entry));
  });
}

export async function getAvailabilityBlocks(user: User, id: number, signal?: AbortSignal): Promise<VehicleAvailabilityBlock[]> {
  if (DEMO_MODE) return ownedVehicle(user, id, getAllVehicles()).availabilityBlocks ?? [];
  const blocks = await apiRequest<VehicleBlockApiDto[]>(`/host/vehicles/${id}/availability-blocks`, { signal });
  return blocks
    .filter((block) => block.reason === "HOST_MANUAL" || block.reason === "MAINTENANCE")
    .map((block) => ({ id: block.id, start: block.startTime, end: block.endTime, reason: block.reason }));
}

export async function addAvailabilityBlock(user: User, id: number, start: string, end: string) {
  const error = rentalPeriodError(start, end);
  if (error) throw new Error(error);
  if (!DEMO_MODE) {
    await apiRequest<VehicleBlockApiDto>(`/host/vehicles/${id}/availability-blocks`, {
      method: "POST",
      body: JSON.stringify({ startTime: start, endTime: end, reason: "HOST_MANUAL" }),
    });
    return;
  }
  const { getBookingError } = await import("./bookingService");
  return withMockStorageLock(() => {
    const vehicles = getAllVehicles();
    const vehicle = ownedVehicle(user, id, vehicles);
    const bookingError = getBookingError(vehicle, start, end);
    if (bookingError) throw new Error(bookingError);
    const blocks = vehicle.availabilityBlocks ?? [];
    const block = { id: blocks.reduce((next, entry) => Math.max(next, entry.id + 1), Date.now()), start, end };
    saveToStorage(VEHICLES_KEY, vehicles.map((entry) => entry.id === id ? { ...entry, availabilityBlocks: [...blocks, block] } : entry));
  });
}

export async function removeAvailabilityBlock(user: User, id: number, blockId: number) {
  if (!DEMO_MODE) {
    await apiRequest<void>(`/host/vehicles/${id}/availability-blocks/${blockId}`, { method: "DELETE" });
    return;
  }
  return withMockStorageLock(() => {
    const vehicles = getAllVehicles();
    const vehicle = ownedVehicle(user, id, vehicles);
    saveToStorage(VEHICLES_KEY, vehicles.map((entry) => entry.id === id
      ? { ...entry, availabilityBlocks: vehicle.availabilityBlocks?.filter((block) => block.id !== blockId) } : entry));
  });
}
