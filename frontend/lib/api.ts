// All calls to the backend live here.
// The backend address comes from frontend/.env.local (NEXT_PUBLIC_API_URL).
// Search and alternatives fall back to the offline medicine list (lib/offline.ts)
// when there is no internet and the user has saved the list on this phone.

import { offlineAlternatives, offlineSearch, packReady, rememberLivePrices } from "./offline";

export const API = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export type CardStatus = "green" | "amber" | "red";

// One medicine line as the scanner reads it (POST /scan)
export type ScannedMedicine = {
  raw_text: string;
  brand_name: string;
  matched_brand: string;
  match_score: number;
  strength: string;
  dosage_form: string;
  dose_pattern: string;
  meal_timing: string;
  duration: string;
  confidence: number;
  status: CardStatus;
};

export type ScanResponse =
  | { ok: true; image_quality: string; needs_review: boolean; medicines: ScannedMedicine[] }
  | { ok: false; reason: string; message: string };

// One brand choice (POST /alternatives)
export type Option = {
  brand_id: number;
  brand: string;
  manufacturer: string;
  price: number;
  unit: string;
  pack_price: number;
  pack_label: string;
  source: string;
  date: string | null;
};

export type MedicineResult =
  | {
      input: string;
      found: true;
      generic: string;
      strength: string;
      dosage_form: string;
      no_substitute: boolean;
      quantity: number;
      prescribed: Option;
      cheapest: Option;
      best: Option;
      recommended: Option;
      all_options: Option[];
      saving: number;
    }
  | { input: string; found: false; reason?: string };

export type AlternativesResponse = {
  total_saving: number;
  medicines: MedicineResult[];
  offline?: boolean; // true when worked out on the phone from the offline list
};

export type SearchResult = {
  brand_name: string;
  strength: string;
  dosage_form: string;
  manufacturer: string;
};

async function check(res: Response) {
  if (!res.ok) {
    let detail = `Server error ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = typeof body.detail === "string" ? body.detail : detail;
    } catch {}
    throw new Error(detail);
  }
  return res.json();
}

/** Use the server; with no internet, use the offline list if it is saved. */
async function withOffline<T>(online: () => Promise<T>, offline: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.onLine === false && (await packReady())) return offline();
  try {
    return await online();
  } catch (e) {
    // fetch() throws TypeError when the network is down (not for server errors)
    if (e instanceof TypeError && (await packReady())) return offline();
    throw e;
  }
}

export async function scanPrescription(file: File): Promise<ScanResponse> {
  const form = new FormData();
  form.append("file", file);
  return check(await fetch(`${API}/scan`, { method: "POST", body: form }));
}

export async function getAlternatives(medicines: ScannedMedicine[]): Promise<AlternativesResponse> {
  const body = {
    medicines: medicines.map((m) => ({
      brand_name: m.matched_brand || m.brand_name,
      strength: m.strength,
      dosage_form: m.dosage_form,
      dose_pattern: m.dose_pattern,
      duration: m.duration,
    })),
  };
  return withOffline(
    async () => {
      const data: AlternativesResponse = await check(
        await fetch(`${API}/alternatives`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
      );
      rememberLivePrices(data); // so offline search uses today's prices too
      return data;
    },
    () => offlineAlternatives(medicines),
  );
}

// ---------------------------------------------------------------------------
// Live prices from MedEx (checked in the background by the server)
// ---------------------------------------------------------------------------

export type LiveStatus = {
  total: number;
  done: number[]; // have a price from MedEx from the last 7 days
  pending: number[]; // still waiting in the queue
  failed: number[];
  errors: Record<string, string>;
  queue_length: number;
};

async function livePost(path: string, brandIds: number[], priority = 0): Promise<LiveStatus> {
  return check(
    await fetch(`${API}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brand_ids: brandIds, priority }),
    }),
  );
}

/** Ask the server to check these brands. The first `priority` jump the queue. */
export const startLivePrices = (brandIds: number[], priority = 0) => livePost("/live-prices", brandIds, priority);
export const livePriceStatus = (brandIds: number[]) => livePost("/live-prices/status", brandIds);

type FoundResult = Extract<MedicineResult, { found: true }>;

/** The brand IDs of the picks on every card (these decide the saving). */
export function pickIds(data: AlternativesResponse): number[] {
  const found = data.medicines.filter((m): m is FoundResult => m.found);
  return [...new Set(found.flatMap((m) => [m.prescribed, m.recommended, m.cheapest, m.best].map((o) => o.brand_id)))];
}

/** The brands to check live: Prescribed, Cheapest, Best and Recommended of every medicine. */
export function brandsToCheck(data: AlternativesResponse): number[] {
  return pickIds(data);
}

export async function searchMedicine(q: string): Promise<SearchResult[]> {
  return withOffline(
    async () => (await check(await fetch(`${API}/search?q=${encodeURIComponent(q)}`))).results,
    () => offlineSearch(q),
  );
}

// A blank medicine, used when the user adds one by hand
export function manualMedicine(r: SearchResult): ScannedMedicine {
  return {
    raw_text: "",
    brand_name: r.brand_name,
    matched_brand: r.brand_name,
    match_score: 100,
    strength: r.strength,
    dosage_form: r.dosage_form,
    dose_pattern: "",
    meal_timing: "unknown",
    duration: "",
    confidence: 1,
    status: "green",
  };
}

export const taka = (n: number) => `৳ ${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

// ---------------------------------------------------------------------------
// Saved prescriptions (needs login)
// ---------------------------------------------------------------------------

export type SavedPrescription = {
  id: string;
  label: string | null; // the name the user gave it
  title: string; // the medicine names
  created_at: string;
  total_saving: number;
  medicines: ScannedMedicine[];
  results: AlternativesResponse;
};

export class LoginRequired extends Error {}

async function authed(path: string, init: RequestInit = {}) {
  const { accessToken } = await import("./supabase");
  const token = await accessToken();
  if (!token) throw new LoginRequired("Please log in first.");
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { ...(init.headers || {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  if (res.status === 401) throw new LoginRequired("Your login has expired. Please log in again.");
  return check(res);
}

export async function savePrescription(medicines: ScannedMedicine[], results: AlternativesResponse, title = "") {
  return authed("/prescriptions", {
    method: "POST",
    body: JSON.stringify({ title: title.trim().slice(0, 80), medicines, results }),
  }) as Promise<{ id: string; created_at: string }>;
}

export async function listPrescriptions(): Promise<SavedPrescription[]> {
  return (await authed("/prescriptions")).prescriptions;
}

export async function deletePrescription(id: string) {
  return authed(`/prescriptions/${id}`, { method: "DELETE" });
}

// ---------------------------------------------------------------------------
// Featured (sponsored) pharmacies
// ---------------------------------------------------------------------------

export type FeaturedPharmacy = {
  pharmacy_id: number;
  name: string;
  address: string | null;
  phone: string | null;
  latitude: number | null;
  longitude: number | null;
};

export async function featuredPharmacies(): Promise<FeaturedPharmacy[]> {
  const data = await check(await fetch(`${API}/featured-pharmacies`));
  return data.pharmacies;
}

// ---------------------------------------------------------------------------
// Dose helpers
// ---------------------------------------------------------------------------

export const MEAL_LABEL: Record<string, string> = {
  before_meal: "before meal",
  after_meal: "after meal",
  with_meal: "with meal",
  unknown: "",
};

/** "Tablet · 1+0+1 · after meal · 7 days". Pass t() to translate the meal words. */
export function describeDose(m: ScannedMedicine, t: (s: string) => string = (s) => s) {
  const meal = MEAL_LABEL[m.meal_timing] ?? "";
  return [m.dosage_form, m.dose_pattern, meal ? t(meal) : "", m.duration].filter(Boolean).join(" · ");
}

/** "5 days" -> 5, "2 weeks" -> 14, "1 month" -> 30; null when not a fixed length */
export function durationDays(duration: string): number | null {
  const m = /(\d+)\s*(day|week|month)/i.exec(duration || "");
  if (!m) return null;
  return Number(m[1]) * ({ day: 1, week: 7, month: 30 } as Record<string, number>)[m[2].toLowerCase()];
}
