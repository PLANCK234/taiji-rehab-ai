/** In-memory cache shared between pages of one app launch (never persisted). */

import type { Overview } from "../api/types";
import type { LibraryItem } from "./view-model";

interface SessionCache {
  overview: Overview | null;
  items: Record<string, LibraryItem>;
}

const cache: SessionCache = { overview: null, items: {} };

export function rememberOverview(overview: Overview): void {
  cache.overview = overview;
}

export function cachedOverview(): Overview | null {
  return cache.overview;
}

export function rememberItems(items: LibraryItem[]): void {
  for (const item of items) cache.items[item.id] = item;
}

export function cachedItem(id: string): LibraryItem | null {
  return cache.items[id] ?? null;
}

export function clearSession(): void {
  cache.overview = null;
  cache.items = {};
}
