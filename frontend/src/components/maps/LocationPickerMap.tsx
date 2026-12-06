"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { ApiError } from "@/services/apiClient";
import { DEMO_MODE } from "@/services/demoMode";
import { reverseGeocode } from "@/services/mapService";
import type { SelectedLocation } from "./LocationPicker";

const API_KEY = process.env.NEXT_PUBLIC_GEOAPIFY_MAP_KEY?.trim() ?? "";

const centers: Record<string, [number, number]> = {
  "TP. Hồ Chí Minh": [10.7769, 106.7009],
  "Hà Nội": [21.0285, 105.8542],
  "Đà Nẵng": [16.0544, 108.2022],
};

const markerStyle: L.CircleMarkerOptions = {
  color: "#047857",
  fillColor: "#10b981",
  fillOpacity: 1,
  weight: 3,
  radius: 9,
};

export default function LocationPickerMap({
  city,
  value,
  onSelect,
  onGeocodingChange,
  onGeocodeError,
}: {
  city: string;
  value: SelectedLocation | null;
  onSelect: (location: SelectedLocation) => void;
  onGeocodingChange: (loading: boolean) => void;
  onGeocodeError: (message: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const selectedRef = useRef(onSelect);
  const geocodingRef = useRef(onGeocodingChange);
  const geocodeErrorRef = useRef(onGeocodeError);
  selectedRef.current = onSelect;
  geocodingRef.current = onGeocodingChange;
  geocodeErrorRef.current = onGeocodeError;
  const initial = useRef({ city, value }).current;
  const [mapError, setMapError] = useState("");

  useEffect(() => {
    if (!API_KEY) {
      setMapError("Cần cấu hình NEXT_PUBLIC_GEOAPIFY_MAP_KEY để hiển thị bản đồ.");
      return;
    }

    let cancelled = false;
    let geocodeRequest = 0;
    let clickHandler: ((event: L.LeafletMouseEvent) => void) | undefined;

    if (!containerRef.current) return;

    const center = initial.value
      ? [initial.value.lat, initial.value.lng] as [number, number]
      : centers[initial.city] ?? centers["TP. Hồ Chí Minh"];
    const map = L.map(containerRef.current, {
      zoomControl: true,
      scrollWheelZoom: false,
    }).setView(center, initial.value ? 15 : 12);
    mapRef.current = map;

    L.tileLayer(
      `https://maps.geoapify.com/v1/tile/osm-carto/{z}/{x}/{y}.png?apiKey=${encodeURIComponent(API_KEY)}`,
      {
        maxZoom: 20,
        attribution: 'Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener">Geoapify</a> | <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>',
      },
    ).addTo(map);

    if (initial.value) {
      markerRef.current = L.circleMarker(center, markerStyle).addTo(map);
    }

    clickHandler = (event) => {
      const requestId = ++geocodeRequest;
      const point = { lat: event.latlng.lat, lng: event.latlng.lng };
      if (markerRef.current) markerRef.current.setLatLng(event.latlng);
      else markerRef.current = L.circleMarker(event.latlng, markerStyle).addTo(map);
      selectedRef.current({ ...point, address: "" });
      geocodeErrorRef.current("");

      if (DEMO_MODE) {
        geocodeErrorRef.current("Chế độ demo không tra địa chỉ tự động; vui lòng nhập địa chỉ bên dưới.");
        return;
      }

      geocodingRef.current(true);
      void reverseGeocode(point.lat, point.lng)
        .then((address) => {
          if (cancelled || requestId !== geocodeRequest) return;
          selectedRef.current({ ...point, address });
          if (!address) geocodeErrorRef.current("Không tìm thấy địa chỉ tại điểm này; vui lòng nhập địa chỉ bên dưới.");
        })
        .catch((error: unknown) => {
          if (!cancelled && requestId === geocodeRequest) {
            const message = error instanceof ApiError && error.status === 401
              ? "Bạn cần đăng nhập lại để tự động lấy địa chỉ. Vui lòng đăng nhập rồi chọn lại điểm."
              : error instanceof Error
                ? error.message
                : "Không lấy được địa chỉ tự động; vui lòng nhập địa chỉ bên dưới.";
            geocodeErrorRef.current(message);
          }
        })
        .finally(() => {
          if (!cancelled && requestId === geocodeRequest) geocodingRef.current(false);
        });
    };
    map.on("click", clickHandler);

    return () => {
      cancelled = true;
      geocodeRequest++;
      if (clickHandler) map.off("click", clickHandler);
      map.remove();
      markerRef.current = null;
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    if (value) {
      const point: L.LatLngExpression = [value.lat, value.lng];
      mapRef.current.setView(point, 15);
      if (markerRef.current) markerRef.current.setLatLng(point);
      else markerRef.current = L.circleMarker(point, markerStyle).addTo(mapRef.current);
    } else {
      mapRef.current.setView(centers[city] ?? centers["TP. Hồ Chí Minh"], 12);
      markerRef.current?.remove();
      markerRef.current = null;
    }
  }, [city, value?.lat, value?.lng]);

  if (mapError) {
    return <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800" role="alert">{mapError}</p>;
  }

  return <div ref={containerRef} className="h-72 w-full rounded-xl border border-slate-200 bg-slate-100" aria-label="Bản đồ chọn vị trí" />;
}
