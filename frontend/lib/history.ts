// History of scans and single-medicine searches, kept only on this phone (IndexedDB).
// On by default; can be turned off or cleared in Settings. Nothing here is sent to the server.

import type { AlternativesResponse, ScannedMedicine } from "./api";
import { idbAvailable, idbClear, idbDelete, idbGet, idbGetAll, idbPut } from "./idb";

export const HISTORY_MAX = 30;
const SETTING = "pco_history"; // "off" when the user turned history off

export type HistoryKind = "scan" | "search";

export type HistoryItem = {
  id: string;
  kind?: HistoryKind; // missing on older entries = "scan"
  created_at: string; // when the scan was made
  updated_at: string; // last price update
  title: string; // medicine names
  total_saving: number;
  medicines: ScannedMedicine[];
  results: AlternativesResponse;
};

export function historyEnabled(): boolean {
  try {
    return localStorage.getItem(SETTING) !== "off";
  } catch {
    return false;
  }
}

export function setHistoryEnabled(on: boolean) {
  try {
    localStorage.setItem(SETTING, on ? "on" : "off");
  } catch {}
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function titleOf(results: AlternativesResponse) {
  return results.medicines.map((m) => (m.found ? m.prescribed.brand : m.input)).join(", ");
}

/**
 * Save a scan or a search, or update it when `id` is given (e.g. after live prices arrive). Returns the id.
 * Searching the same medicine again replaces the older search entry and moves it to the top.
 */
export async function saveToHistory(
  medicines: ScannedMedicine[],
  results: AlternativesResponse,
  id?: string,
  kind: HistoryKind = "scan",
) {
  if (!historyEnabled() || !idbAvailable()) return null;
  const now = new Date().toISOString();
  let key = id;
  let old = id ? await idbGet<HistoryItem>("history", id) : undefined;
  let bump = false;
  if (!id && kind === "search") {
    const same = (await listHistory()).find((x) => x.kind === "search" && x.title === titleOf(results));
    if (same) { key = same.id; old = same; bump = true; }
  }
  key = key ?? newId();
  const item: HistoryItem = {
    id: key,
    kind,
    created_at: bump ? now : old?.created_at ?? now,
    updated_at: now,
    title: titleOf(results),
    total_saving: results.total_saving,
    medicines,
    results,
  };
  await idbPut("history", item);
  // Ask the browser not to clear the history when the phone is low on space
  navigator.storage?.persist?.().catch(() => {});
  // Keep only the newest HISTORY_MAX
  const all = await listHistory();
  await Promise.all(all.slice(HISTORY_MAX).map((x) => idbDelete("history", x.id)));
  return key;
}

/** Newest first. */
export async function listHistory(): Promise<HistoryItem[]> {
  if (!idbAvailable()) return [];
  const all = await idbGetAll<HistoryItem>("history");
  return all.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export const deleteFromHistory = (id: string) => idbDelete("history", id);
export const clearHistory = () => idbClear("history");
