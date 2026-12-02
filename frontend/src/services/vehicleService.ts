import { SEED_VEHICLES } from "@/data/seed";
import type { BodyType, FuelType, TransmissionType } from "@/types/catalog";
import type { User, Vehicle } from "@/types/rental";
import { DEMO_MODE } from "./demoMode";
import { loadFromStorage, saveToStorage, withMockStorageLock } from "./storage";

const VEHICLES_KEY = "goride_vehicles";
export const CITIES = ["TP. Hồ Chí Minh", "Hà Nội", "Đà Nẵng"];

export interface VehicleFilter {
  city?: string;
  query?: string;
  bodyType?: BodyType | "";
  transmission?: TransmissionType | "";
  fuelType?: FuelType | "";
  minSeats?: number;
}

const sampleVehicles = DEMO_MODE ? SEED_VEHICLES : SEED_VEHICLES
  .filter((vehicle) => vehicle.status === "ACTIVE").map((vehicle) => ({ ...vehicle, hostId: -1 }));

export function getAllVehicles(): Vehicle[] {
  return loadFromStorage(VEHICLES_KEY, sampleVehicles);
}

function normalizeSearch(value: string) {
  return value.trim().toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/g, "d");
}

export function searchActiveVehicles(filter: VehicleFilter): Vehicle[] {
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

export function getVehicleById(id: number): Vehicle | undefined {
  return getAllVehicles().find((vehicle) => vehicle.id === id);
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
  "addressText" | "district" | "city" | "currentOdo" | "images" | "featureNames" | "pricing">;

export async function submitHostVehicle(user: User, payload: VehicleForm, id?: number): Promise<Vehicle> {
  if (user.role !== "HOST" || user.status !== "ACTIVE") throw new Error("Chỉ tài khoản chủ xe được đăng xe.");
  const plate = payload.licensePlate.toUpperCase().replace(/[\s.-]/g, "");
  if (!/^\d{2}[A-Z]{1,2}\d{4,6}$/.test(plate) || !payload.addressText.trim() ||
    !payload.district.trim() || !CITIES.includes(payload.city) || !payload.color.trim() ||
    !Number.isInteger(payload.manufactureYear) || payload.manufactureYear < 1990 ||
    payload.manufactureYear > new Date().getFullYear() || !Number.isInteger(payload.currentOdo) ||
    payload.currentOdo < 0 || !Number.isInteger(payload.pricing.baseDailyPrice) || payload.pricing.baseDailyPrice < 1 ||
    !payload.images[0]?.imageUrl) {
    throw new Error("Vui lòng kiểm tra biển số, thông tin, giá thuê và ảnh xe.");
  }

  return withMockStorageLock(() => {
    const vehicles = getAllVehicles();
    const previous = id === undefined ? undefined : ownedVehicle(user, id, vehicles);
    if (previous && previous.status !== "REJECTED") throw new Error("Chỉ hồ sơ bị từ chối mới có thể chỉnh sửa và gửi lại.");
    if (vehicles.some((vehicle) => vehicle.id !== id && vehicle.licensePlate.toUpperCase().replace(/[\s.-]/g, "") === plate)) {
      throw new Error("Biển số xe đã được đăng ký.");
    }
    const vehicle: Vehicle = {
      ...payload, id: previous?.id ?? vehicles.reduce((next, entry) => Math.max(next, entry.id + 1), Date.now()),
      hostId: user.id, hostName: user.fullName, hostReputation: user.reputationScore,
      licensePlate: payload.licensePlate.trim().toUpperCase(), city: payload.city,
      addressText: payload.addressText.trim(), district: payload.district.trim(),
      color: payload.color.trim(), description: payload.description.trim(),
      status: "PENDING", ratingAvg: 0, tripCount: 0,
    };
    saveToStorage(VEHICLES_KEY, [vehicle, ...vehicles.filter((entry) => entry.id !== id)]);
    return vehicle;
  });
}

export async function reviewVehicle(user: User, id: number, status: "ACTIVE" | "REJECTED", reason?: string) {
  if (!["ADMIN", "STAFF"].includes(user.role) || user.status !== "ACTIVE") throw new Error("Bạn không có quyền duyệt xe.");
  if (status === "REJECTED" && !reason?.trim()) throw new Error("Vui lòng nhập lý do từ chối.");
  return withMockStorageLock(() => {
    const vehicles = getAllVehicles();
    if (!vehicles.some((entry) => entry.id === id && entry.status === "PENDING")) throw new Error("Xe không còn chờ duyệt.");
    saveToStorage(VEHICLES_KEY, vehicles.map((entry) => entry.id === id ? { ...entry, status,
      rejectionReason: status === "REJECTED" ? reason?.trim() : undefined } : entry));
  });
}

export async function updateHostVehicleStatus(user: User, id: number, status: "ACTIVE" | "MAINTENANCE" | "INACTIVE") {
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

export async function addAvailabilityBlock(user: User, id: number, start: string, end: string) {
  const { getBookingError } = await import("./bookingService");
  return withMockStorageLock(() => {
    const vehicles = getAllVehicles();
    const vehicle = ownedVehicle(user, id, vehicles);
    const error = getBookingError(vehicle, start, end);
    if (error) throw new Error(error);
    const blocks = vehicle.availabilityBlocks ?? [];
    const block = { id: blocks.reduce((next, entry) => Math.max(next, entry.id + 1), Date.now()), start, end };
    saveToStorage(VEHICLES_KEY, vehicles.map((entry) => entry.id === id ? { ...entry, availabilityBlocks: [...blocks, block] } : entry));
  });
}

export async function removeAvailabilityBlock(user: User, id: number, blockId: number) {
  return withMockStorageLock(() => {
    const vehicles = getAllVehicles();
    const vehicle = ownedVehicle(user, id, vehicles);
    saveToStorage(VEHICLES_KEY, vehicles.map((entry) => entry.id === id
      ? { ...entry, availabilityBlocks: vehicle.availabilityBlocks?.filter((block) => block.id !== blockId) } : entry));
  });
}
