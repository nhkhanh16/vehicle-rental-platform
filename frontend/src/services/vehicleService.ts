import { SEED_VEHICLES } from "@/data/seed";
import { BodyType, FuelType, TransmissionType } from "@/types/catalog";
import { Vehicle, VehicleStatus } from "@/types/rental";
import { loadFromStorage, saveToStorage } from "./storage";

const VEHICLES_KEY = "goride_vehicles";

export interface VehicleFilter {
  city?: string;
  query?: string;
  bodyType?: BodyType | "";
  transmission?: TransmissionType | "";
  fuelType?: FuelType | "";
  minSeats?: number;
}

export function getAllVehicles(): Vehicle[] {
  return loadFromStorage<Vehicle[]>(VEHICLES_KEY, SEED_VEHICLES);
}

export function searchActiveVehicles(filter: VehicleFilter): Vehicle[] {
  return getAllVehicles().filter((v) => {
    if (v.status !== "ACTIVE") return false;
    if (
      filter.city &&
      !v.city.toLowerCase().includes(filter.city.toLowerCase())
    ) {
      return false;
    }
    if (filter.query) {
      const q = filter.query.toLowerCase();
      const matchName = `${v.brandName} ${v.modelName}`
        .toLowerCase()
        .includes(q);
      const matchDistrict = v.district.toLowerCase().includes(q);
      if (!matchName && !matchDistrict) return false;
    }
    if (filter.bodyType && v.bodyType !== filter.bodyType) return false;
    if (filter.transmission && v.transmission !== filter.transmission)
      return false;
    if (filter.fuelType && v.fuelType !== filter.fuelType) return false;
    if (filter.minSeats && v.seats < filter.minSeats) return false;
    return true;
  });
}

export function getVehicleById(id: number): Vehicle | undefined {
  return getAllVehicles().find((v) => v.id === id);
}

export function createHostVehicle(
  payload: Omit<
    Vehicle,
    "id" | "status" | "ratingAvg" | "tripCount" | "rejectionReason"
  >
): Vehicle {
  const vehicles = getAllVehicles();
  const newVehicle: Vehicle = {
    ...payload,
    id: Date.now(),
    status: "PENDING",
    ratingAvg: 5.0,
    tripCount: 0,
  };
  saveToStorage(VEHICLES_KEY, [newVehicle, ...vehicles]);
  return newVehicle;
}

export function updateVehicleStatus(
  id: number,
  status: VehicleStatus,
  rejectionReason?: string
): Vehicle[] {
  const updated = getAllVehicles().map((v) =>
    v.id === id
      ? {
          ...v,
          status,
          rejectionReason: status === "REJECTED" ? rejectionReason : undefined,
        }
      : v
  );
  saveToStorage(VEHICLES_KEY, updated);
  return updated;
}
