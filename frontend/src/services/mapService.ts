import { apiRequest } from "./apiClient";

export interface AddressSuggestion {
  address: string;
  lat: number;
  lng: number;
}

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  const response = await apiRequest<{ address: string }>("/maps/reverse-geocode", {
    method: "POST",
    body: JSON.stringify({ lat, lng }),
  });
  return response.address;
}

export function searchAddresses(text: string, signal?: AbortSignal): Promise<AddressSuggestion[]> {
  return apiRequest<AddressSuggestion[]>("/maps/autocomplete", {
    method: "POST",
    body: JSON.stringify({ text }),
    signal,
  });
}
