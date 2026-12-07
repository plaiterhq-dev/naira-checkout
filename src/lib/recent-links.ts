"use client";

import { useSyncExternalStore } from "react";

/** Links this seller made on this device. Kept in the browser only; nothing is stored on a server. */
export type RecentLink = { url: string; title: string; priceNgn: number; createdAt: number };

const KEY = "naira-checkout:links";
const EVENT = "naira-checkout:links";
const EMPTY: RecentLink[] = [];
let cache: { raw: string | null; value: RecentLink[] } = { raw: null, value: EMPTY };

function read(): RecentLink[] {
  const raw = localStorage.getItem(KEY);
  if (raw !== cache.raw) {
    try {
      cache = { raw, value: raw ? (JSON.parse(raw) as RecentLink[]) : EMPTY };
    } catch {
      cache = { raw, value: EMPTY };
    }
  }
  return cache.value;
}

export function saveLink(link: RecentLink) {
  const next = [link, ...read().filter((l) => l.url !== link.url)].slice(0, 30);
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(EVENT));
}

export function useRecentLinks() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(EVENT, cb);
        window.removeEventListener("storage", cb);
      };
    },
    read,
    () => EMPTY,
  );
}

/** The seller wallet this device last used, so Payments opens on it. */
const SELLER_KEY = "naira-checkout:seller";

export function rememberSeller(address: string) {
  if (localStorage.getItem(SELLER_KEY) === address) return;
  localStorage.setItem(SELLER_KEY, address);
  window.dispatchEvent(new Event(EVENT));
}

export function useSeller() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(EVENT, cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => localStorage.getItem(SELLER_KEY) ?? "",
    () => "",
  );
}
