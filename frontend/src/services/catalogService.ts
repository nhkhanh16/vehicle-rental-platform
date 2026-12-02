import {
  CarModel,
  CarModelRequest,
  Feature,
  FeatureRequest,
  HealthStatus,
} from "@/types/catalog";
import { apiRequest } from "./apiClient";
import { DEMO_MODE } from "./demoMode";
import { SEED_VEHICLES } from "@/data/seed";
import { loadFromStorage, saveToStorage } from "./storage";

const MODELS = "catalog_models";
const FEATURES = "catalog_features";
const sampleModels: CarModel[] = SEED_VEHICLES.map(({ modelId, brandName, modelName, bodyType, seats, transmission, fuelType }) => ({
  id: modelId, brandName, modelName, bodyType, seats, transmission, fuelType,
}));
const sampleFeatures: Feature[] = [...new Set(SEED_VEHICLES.flatMap((vehicle) => vehicle.featureNames))]
  .map((name, index) => ({ id: index + 1, code: `FEATURE_${index + 1}`, name, icon: null }));

function storeItem<T extends { id: number }>(key: string, all: T[], data: Omit<T, "id">, id?: number): T {
  if (id !== undefined && !all.some((item) => item.id === id)) throw new Error("Không tìm thấy mục cần cập nhật.");
  const item = { ...data, id: id ?? Date.now() } as T;
  saveToStorage(key, id === undefined ? [...all, item] : all.map((current) => current.id === id ? item : current));
  return item;
}

function storeModel(data: CarModelRequest, id?: number): CarModel {
  const all = loadFromStorage(MODELS, sampleModels);
  const model = { ...data, brandName: data.brandName.trim(), modelName: data.modelName.trim() };
  if (!model.brandName || !model.modelName || !Number.isInteger(model.seats) || model.seats < 2) {
    throw new Error("Thông tin dòng xe chưa hợp lệ.");
  }
  if (all.some((item) => item.id !== id && item.brandName.toLowerCase() === model.brandName.toLowerCase() &&
    item.modelName.toLowerCase() === model.modelName.toLowerCase() && item.transmission === model.transmission && item.fuelType === model.fuelType)) {
    throw new Error("Dòng xe này đã tồn tại.");
  }
  return storeItem(MODELS, all, model, id);
}

function storeFeature(data: FeatureRequest, id?: number): Feature {
  const all = loadFromStorage(FEATURES, sampleFeatures);
  const feature = { code: data.code.trim().toUpperCase(), name: data.name.trim(), icon: data.icon?.trim() || null };
  if (!feature.code || !feature.name) throw new Error("Vui lòng nhập mã và tên tiện nghi.");
  if (all.some((item) => item.id !== id && item.code === feature.code)) throw new Error("Mã tiện nghi này đã tồn tại.");
  return storeItem(FEATURES, all, feature, id);
}

export async function checkHealth(): Promise<HealthStatus> {
  if (DEMO_MODE) return { status: "DEMO", service: "GoRide", timestamp: new Date().toISOString() };
  return apiRequest<HealthStatus>("/health");
}

export async function getCarModels(): Promise<CarModel[]> {
  if (DEMO_MODE) return loadFromStorage(MODELS, sampleModels);
  return apiRequest<CarModel[]>("/car-models");
}

export async function createCarModel(data: CarModelRequest): Promise<CarModel> {
  if (DEMO_MODE) return storeModel(data);
  return apiRequest<CarModel>("/car-models", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateCarModel(
  id: number,
  data: CarModelRequest
): Promise<CarModel> {
  if (DEMO_MODE) return storeModel(data, id);
  return apiRequest<CarModel>(`/car-models/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function deleteCarModel(id: number): Promise<void> {
  if (DEMO_MODE) {
    const { getAllVehicles } = await import("./vehicleService");
    if (getAllVehicles().some((vehicle) => vehicle.modelId === id)) throw new Error("Dòng xe đang được sử dụng.");
    return saveToStorage(MODELS, loadFromStorage(MODELS, sampleModels).filter((item) => item.id !== id));
  }
  return apiRequest<void>(`/car-models/${id}`, {
    method: "DELETE",
  });
}

export async function getFeatures(): Promise<Feature[]> {
  if (DEMO_MODE) return loadFromStorage(FEATURES, sampleFeatures);
  return apiRequest<Feature[]>("/features");
}

export async function createFeature(data: FeatureRequest): Promise<Feature> {
  if (DEMO_MODE) return storeFeature(data);
  return apiRequest<Feature>("/features", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateFeature(
  id: number,
  data: FeatureRequest
): Promise<Feature> {
  if (DEMO_MODE) return storeFeature(data, id);
  return apiRequest<Feature>(`/features/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function deleteFeature(id: number): Promise<void> {
  if (DEMO_MODE) return saveToStorage(FEATURES, loadFromStorage(FEATURES, sampleFeatures).filter((item) => item.id !== id));
  return apiRequest<void>(`/features/${id}`, {
    method: "DELETE",
  });
}
