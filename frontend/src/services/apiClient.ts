import { ApiErrorResponse } from "@/types/catalog";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";

export async function apiRequest<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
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
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}
