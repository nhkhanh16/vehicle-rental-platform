export type BodyType = "SEDAN" | "SUV" | "MPV" | "HATCHBACK" | "PICKUP";
export type TransmissionType = "AUTO" | "MANUAL";
export type FuelType = "GASOLINE" | "DIESEL" | "ELECTRIC" | "HYBRID";

export const BODY_TYPES: BodyType[] = [
  "SEDAN",
  "SUV",
  "MPV",
  "HATCHBACK",
  "PICKUP",
];

export const TRANSMISSION_TYPES: TransmissionType[] = ["AUTO", "MANUAL"];

export const FUEL_TYPES: FuelType[] = [
  "GASOLINE",
  "DIESEL",
  "ELECTRIC",
  "HYBRID",
];

export interface CarModel {
  id: number;
  brandName: string;
  modelName: string;
  bodyType: BodyType;
  seats: number;
  transmission: TransmissionType;
  fuelType: FuelType;
}

export interface CarModelRequest {
  brandName: string;
  modelName: string;
  bodyType: BodyType;
  seats: number;
  transmission: TransmissionType;
  fuelType: FuelType;
}

export interface Feature {
  id: number;
  code: string;
  name: string;
  icon: string | null;
}

export interface FeatureRequest {
  code: string;
  name: string;
  icon?: string;
}

export interface HealthStatus {
  status: string;
  service: string;
  timestamp: string;
}

export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  validationErrors?: Record<string, string>;
}
