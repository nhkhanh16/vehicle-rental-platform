import { DEMO_MODE } from "./demoMode";

export const MOCK_STORAGE_CHANGED = "goride:storage";

function storageKey(key: string) {
  return `${DEMO_MODE ? "goride_demo_v1" : "goride_mock_v1"}:${key}`;
}

export function loadFromStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(storageKey(key));
    return raw === null ? fallback : JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(storageKey(key), JSON.stringify(value));
  } catch {
    throw new Error("Không thể lưu dữ liệu trên trình duyệt. Hãy kiểm tra dung lượng và cài đặt lưu trữ.");
  }
  window.dispatchEvent(new Event(MOCK_STORAGE_CHANGED));
}

export async function withMockStorageLock<T>(commit: () => T): Promise<T> {
  return navigator.locks ? navigator.locks.request(storageKey("write"), commit) : commit();
}
