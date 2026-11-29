import {
  CarModel,
  CarModelRequest,
  Feature,
  FeatureRequest,
  HealthStatus,
} from "@/types/catalog";
import { apiRequest } from "./apiClient";

export function checkHealth(): Promise<HealthStatus> {
  return apiRequest<HealthStatus>("/health");
}

export function getCarModels(): Promise<CarModel[]> {
  return apiRequest<CarModel[]>("/car-models");
}

export function createCarModel(data: CarModelRequest): Promise<CarModel> {
  return apiRequest<CarModel>("/car-models", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateCarModel(
  id: number,
  data: CarModelRequest
): Promise<CarModel> {
  return apiRequest<CarModel>(`/car-models/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function deleteCarModel(id: number): Promise<void> {
  return apiRequest<void>(`/car-models/${id}`, {
    method: "DELETE",
  });
}

export function getFeatures(): Promise<Feature[]> {
  return apiRequest<Feature[]>("/features");
}

export function createFeature(data: FeatureRequest): Promise<Feature> {
  return apiRequest<Feature>("/features", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateFeature(
  id: number,
  data: FeatureRequest
): Promise<Feature> {
  return apiRequest<Feature>(`/features/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function deleteFeature(id: number): Promise<void> {
  return apiRequest<void>(`/features/${id}`, {
    method: "DELETE",
  });
}
