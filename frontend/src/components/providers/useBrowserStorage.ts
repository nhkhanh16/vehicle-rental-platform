"use client";

import { useSyncExternalStore } from "react";
import { MOCK_STORAGE_CHANGED } from "@/services/storage";

let version = 0;
const subscribers = new Set<() => void>();

function notify() {
  version++;
  for (const subscriber of subscribers) subscriber();
}

function subscribe(subscriber: () => void) {
  if (subscribers.size === 0) {
    window.addEventListener("storage", notify);
    window.addEventListener(MOCK_STORAGE_CHANGED, notify);
  }
  subscribers.add(subscriber);
  return () => {
    subscribers.delete(subscriber);
    if (subscribers.size === 0) {
      window.removeEventListener("storage", notify);
      window.removeEventListener(MOCK_STORAGE_CHANGED, notify);
    }
  };
}

export function useBrowserStorage() {
  return useSyncExternalStore(subscribe, () => version, () => -1) >= 0;
}
