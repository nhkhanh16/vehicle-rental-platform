"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { DEMO_MODE } from "@/services/demoMode";
import { searchAddresses, type AddressSuggestion } from "@/services/mapService";

export interface SelectedLocation {
  lat: number;
  lng: number;
  address: string;
}

const LocationMap = dynamic(() => import("./LocationPickerMap"), {
  ssr: false,
  loading: () => <div className="h-72 animate-pulse rounded-xl bg-slate-100" />,
});

export default function LocationPicker({
  label,
  city,
  value,
  onChange,
  initialAddress = "",
  onClearSelection,
}: {
  label: string;
  city: string;
  value: SelectedLocation | null;
  onChange: (value: SelectedLocation) => void;
  initialAddress?: string;
  onClearSelection?: () => void;
}) {
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState("");
  const [addressInput, setAddressInput] = useState(value?.address ?? initialAddress);
  const addressInputRef = useRef(value?.address ?? initialAddress);
  const keepSearchDraft = useRef(false);
  const pinNeedsAddress = useRef(false);
  const [searchText, setSearchText] = useState("");
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);

  useEffect(() => {
    if (!value && keepSearchDraft.current) {
      keepSearchDraft.current = false;
      return;
    }
    const nextAddress = value?.address ?? initialAddress;
    if (nextAddress === addressInputRef.current) return;
    addressInputRef.current = nextAddress;
    setAddressInput(nextAddress);
    setSearchText("");
    setSuggestions([]);
    setSearchError("");
    setSuggestionsOpen(false);
  }, [value, initialAddress]);

  useEffect(() => {
    const query = searchText.trim();
    if (!suggestionsOpen || query.length < 3) {
      setSuggestions([]);
      setSearching(false);
      setSearchError("");
      return;
    }

    if (DEMO_MODE) {
      setSuggestions([]);
      setSearching(false);
      setSearchError("Gợi ý địa chỉ chỉ khả dụng khi chạy ở chế độ API.");
      return;
    }

    setSuggestions([]);
    setSearching(true);
    setSearchError("");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      searchAddresses(query.slice(0, 200), controller.signal)
        .then((results) => {
          if (!controller.signal.aborted) setSuggestions(results);
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          const message = error instanceof Error ? error.message : "Không tìm được gợi ý địa chỉ.";
          setSearchError(message);
          setSuggestions([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 350);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [searchText, suggestionsOpen]);

  function chooseSuggestion(suggestion: AddressSuggestion) {
    pinNeedsAddress.current = false;
    addressInputRef.current = suggestion.address;
    setAddressInput(suggestion.address);
    setSearchText("");
    setSuggestions([]);
    setSearchError("");
    setSuggestionsOpen(false);
    setGeocodeError("");
    onChange(suggestion);
  }

  return (
    <section className="space-y-2 text-sm">
      <h3 className="font-medium">{label}</h3>
      <p className="text-xs text-slate-600">Nhập ít nhất 3 ký tự rồi chọn gợi ý, hoặc bấm lên bản đồ để chọn vị trí.</p>
      <LocationMap
        city={city}
        value={value}
        onSelect={(location) => {
          pinNeedsAddress.current = !location.address;
          setGeocodeError("");
          onChange(location);
        }}
        onGeocodingChange={setGeocoding}
        onGeocodeError={setGeocodeError}
      />
      {value && <p className="text-xs text-slate-600">
        Tọa độ: {value.lat.toFixed(6)}, {value.lng.toFixed(6)}
      </p>}
      <div
        className="relative"
        onBlur={(event) => {
          const nextFocus = event.relatedTarget;
          if (!(nextFocus instanceof Node) || !event.currentTarget.contains(nextFocus)) {
            setSuggestionsOpen(false);
          }
        }}
      >
        <label className="block">
          Địa chỉ
          <input
            value={addressInput}
            onFocus={() => {
              if (!value) setSearchText(addressInput);
              setSuggestionsOpen(true);
            }}
            onChange={(event) => {
              const nextAddress = event.target.value;
              addressInputRef.current = nextAddress;
              setAddressInput(nextAddress);
              setSearchText(nextAddress);
              setSuggestionsOpen(true);
              setSearchError("");
              setGeocodeError("");
              if (value && onClearSelection && !pinNeedsAddress.current && nextAddress !== value.address) {
                keepSearchDraft.current = true;
                onClearSelection();
              } else if (value) {
                onChange({ ...value, address: nextAddress });
              }
            }}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            maxLength={300}
            placeholder="Nhập địa chỉ để tìm..."
            autoComplete="off"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={suggestionsOpen && searchText.trim().length >= 3}
            aria-controls="location-address-suggestions"
            required
            disabled={geocoding}
          />
        </label>
        {suggestionsOpen && searchText.trim().length >= 3 && (
          <div
            id="location-address-suggestions"
            role="listbox"
            className="absolute z-[1100] mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
          >
            {searching && <p className="px-3 py-2 text-xs text-slate-500" role="status">Đang tìm địa chỉ...</p>}
            {searchError && <p className="px-3 py-2 text-xs text-amber-700" role="status">{searchError}</p>}
            {!searching && !searchError && suggestions.length === 0 && (
              <p className="px-3 py-2 text-xs text-slate-500" role="status">Không tìm thấy địa chỉ phù hợp.</p>
            )}
            {suggestions.map((suggestion, index) => (
              <button
                key={`${suggestion.lat}-${suggestion.lng}-${index}`}
                type="button"
                role="option"
                aria-selected="false"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseSuggestion(suggestion)}
                className="block w-full px-3 py-2 text-left text-sm hover:bg-emerald-50 focus:bg-emerald-50 focus:outline-none"
              >
                {suggestion.address}
              </button>
            ))}
          </div>
        )}
      </div>
      {geocoding && <p className="text-xs text-slate-500" role="status">Đang tìm địa chỉ...</p>}
      {geocodeError && <p className="text-xs text-amber-700" role="status">{geocodeError}</p>}
      <p className="text-[11px] text-slate-500">Powered by Geoapify | © OpenStreetMap contributors</p>
    </section>
  );
}
