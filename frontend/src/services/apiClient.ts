import { ApiErrorResponse } from "@/types/catalog";

const API_BASE_URL = "/api/backend";

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const headers = new Headers(options?.headers);
  const isFormData = typeof FormData !== "undefined" && options?.body instanceof FormData;
  if (isFormData) headers.delete("Content-Type");
  if (options?.body != null && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Yêu cầu thất bại (${response.status})`;
    try {
      const errData: ApiErrorResponse = await response.json();
      if (errData.validationErrors) {
        const details = Object.values(errData.validationErrors).join(", ");
        message = details || errData.message;
      } else if (errData.message) {
        message = errData.message;
      }
    } catch {
      // Fallback to default message
    }
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}
