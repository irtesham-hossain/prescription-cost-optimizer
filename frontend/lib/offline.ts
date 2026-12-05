// Offline medicine list: download (only after the user agrees), keep in
// IndexedDB, and search / compare on the phone with the SAME rules as the
// server (backend/main.py): fuzzy match like PostgreSQL pg_trgm, the same
// Recommended score, and ties broken in brand_id order like the database.
// Offline prices are dataset prices; live MedEx prices need internet.

import type { AlternativesResponse, MedicineResult, Option, ScannedMedicine, SearchResult } from "./api";
import { idbAvailable, idbDelete, idbGet, idbPut } from "./idb";

export const PACK_URL = "/offline/medicines.json";
export const PACK_VERSION_URL = "/offline/version.json";
const CONSENT = "pco_offline"; // "yes" | "no"; missing = not asked yet

// ---------------------------------------------------------------------------
// Pack format (made by data/build_offline_pack.py)
// ---------------------------------------------------------------------------

type BrandRow = [
  id: number,
  name: string,
  groupId: number,
  maker: number,
  comparePrice: number,
  unit: number,
  unitLabel: string,
  unitPrice: number,
  availability: number,
  live?: number, // 1 = price from MedEx (live), when the list was built from the database
  date?: string, // date of that live price (YYYY-MM-DD)
];

export type Pack = {
  version: string;
  dataset_date: string;
  count: number;
  generics: [string, number][];
  manufacturers: [string, number][];
  units: string[];
  groups: [number, number, string, string][];
  brands: BrandRow[];
};

export type PackMeta = { version: string; dataset_date: string; count: number; bytes: number; saved_at: string };

// ---------------------------------------------------------------------------
// Consent and storage
// ---------------------------------------------------------------------------

export function offlineConsent(): "yes" | "no" | null {
  try {
    const v = localStorage.getItem(CONSENT);
    return v === "yes" || v === "no" ? v : null;
  } catch {
    return null;
  }
}

export function setOfflineConsent(v: "yes" | "no") {
  try {
    localStorage.setItem(CONSENT, v);
  } catch {}
}

export async function getPackMeta(): Promise<PackMeta | null> {
  if (!idbAvailable()) return null;
  try {
    return (await idbGet<PackMeta>("pack", "meta")) ?? null;
  } catch {
    return null;
  }
}

let memory: Index | null = null;

/** Download the list and keep it on this phone. */
export async function downloadPack(): Promise<PackMeta> {
  const res = await fetch(PACK_URL, { cache: "no-cache" });
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const text = await res.text();
  const pack = JSON.parse(text) as Pack;
  if (!pack.version || !Array.isArray(pack.brands) || pack.brands.length === 0) throw new Error("The medicine list is damaged.");
  const meta: PackMeta = {
    version: pack.version,
    dataset_date: pack.dataset_date,
    count: pack.count,
    bytes: text.length,
    saved_at: new Date().toISOString(),
  };
  await idbPut("pack", pack, "data");
  await idbPut("pack", meta, "meta");
  memory = null;
  // Ask the browser not to clear it when space runs low (it may say no)
  try {
    await navigator.storage?.persist?.();
  } catch {}
  return meta;
}

export async function deletePack() {
  memory = null;
  await idbDelete("pack", "data");
  await idbDelete("pack", "meta");
}

/** Newer list on the server? Returns its version, or null. Needs internet. */
export async function packUpdateAvailable(): Promise<string | null> {
  const meta = await getPackMeta();
  if (!meta) return null;
  try {
    const res = await fetch(PACK_VERSION_URL, { cache: "no-cache" });
    if (!res.ok) return null;
    const v = (await res.json()) as { version: string };
    return v.version && v.version !== meta.version ? v.version : null;
  } catch {
    return null;
  }
}

export async function packReady() {
  return Boolean(await getPackMeta());
}

// ---------------------------------------------------------------------------
// Fuzzy matching, same as PostgreSQL pg_trgm similarity()
// ---------------------------------------------------------------------------

/** Words of letters/digits, each padded as "  word " and cut into 3-letter pieces. */
export function trigrams(s: string): Set<string> {
  const out = new Set<string>();
  for (const w of s.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
    if (!w) continue;
    const p = `  ${w} `;
    for (let i = 0; i + 3 <= p.length; i++) out.add(p.slice(i, i + 3));
  }
  return out;
}

export function similarity(a: Set<string>, b: Set<string>) {
  if (a.size === 0 || b.size === 0) return 0;
  let common = 0;
  for (const x of a) if (b.has(x)) common++;
  return common / (a.size + b.size - common);
}

const THRESHOLD = 0.3; // pg_trgm.similarity_threshold default; the % operator means "more than this"

// ---------------------------------------------------------------------------
// In-memory index
// ---------------------------------------------------------------------------

type Brand = {
  id: number;
  name: string;
  lower: string;
  grams?: Set<string>;
  group: number;
  maker: string;
  tier: number;
  price: number;
  unit: string;
  unitLabel: string;
  unitPrice: number;
  availability: number;
  source: "dataset" | "live";
  date: string | null; // null = the list's dataset date
};

type Group = { generic: string; noSubstitute: boolean; strength: string; form: string };

type Index = { meta: { version: string; dataset_date: string }; brands: Brand[]; byGroup: Map<number, Brand[]>; groups: Map<number, Group> };

async function index(): Promise<Index> {
  if (memory) {
    applyLivePrices(memory);
    return memory;
  }
  const pack = await idbGet<Pack>("pack", "data");
  if (!pack) throw new Error("The medicine list is not saved on this phone.");
  const groups = new Map<number, Group>();
  for (const [id, g, strength, form] of pack.groups) {
    const [generic, noSub] = pack.generics[g];
    groups.set(id, { generic, noSubstitute: noSub === 1, strength, form });
  }
  const brands: Brand[] = pack.brands.map(([id, name, group, maker, price, unit, unitLabel, unitPrice, availability, live, liveDate]) => ({
    id,
    name,
    lower: name.toLowerCase(),
    group,
    maker: pack.manufacturers[maker][0],
    tier: pack.manufacturers[maker][1],
    price,
    unit: pack.units[unit],
    unitLabel,
    unitPrice,
    availability,
    source: live === 1 ? "live" : "dataset",
    date: live === 1 && liveDate ? liveDate : null,
  }));
  const byGroup = new Map<number, Brand[]>();
  for (const b of brands) {
    // brands are already in brand_id order, like the database
    const list = byGroup.get(b.group);
    if (list) list.push(b);
    else byGroup.set(b.group, [b]);
  }
  memory = { meta: { version: pack.version, dataset_date: pack.dataset_date }, brands, byGroup, groups };
  liveSeen = ""; // fresh list: apply the saved live prices again
  applyLivePrices(memory);
  return memory;
}

const gramsOf = (b: Brand) => (b.grams ??= trigrams(b.name));

/** Stable sort (keeps brand_id order for ties, like the database usually does). */
function sortBy<T>(list: T[], key: (x: T) => number[]): T[] {
  return list
    .map((x, i) => ({ x, i, k: key(x) }))
    .sort((a, b) => {
      for (let j = 0; j < a.k.length; j++) if (a.k[j] !== b.k[j]) return a.k[j] - b.k[j];
      return a.i - b.i;
    })
    .map((e) => e.x);
}

// ---------------------------------------------------------------------------
// Search (same as GET /search)
// ---------------------------------------------------------------------------

export async function offlineSearch(q: string): Promise<SearchResult[]> {
  const idx = await index();
  const query = q.trim();
  const ql = query.toLowerCase();
  const qg = trigrams(query);
  const hits: { b: Brand; prefix: number; sim: number }[] = [];
  for (const b of idx.brands) {
    const prefix = b.lower.startsWith(ql) ? 1 : 0;
    const sim = similarity(gramsOf(b), qg);
    if (prefix || sim > THRESHOLD) hits.push({ b, prefix, sim });
  }
  return sortBy(hits, (h) => [-h.prefix, -h.sim])
    .slice(0, 12)
    .map(({ b }) => {
      const g = idx.groups.get(b.group)!;
      return { brand_name: b.name, strength: g.strength, dosage_form: g.form, manufacturer: b.maker };
    });
}

// ---------------------------------------------------------------------------
// Alternatives (same as POST /alternatives)
// ---------------------------------------------------------------------------

const QUALITY: Record<number, number> = { 1: 1.0, 2: 0.6, 3: 0.3 };
const W_PRICE = 0.5;
const W_QUALITY = 0.3;
const W_AVAIL = 0.2;

const digits = (text: string) => (text || "").match(/\d+(?:\.\d+)?/g) ?? [];
const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Same as units_needed() in main.py: '1+0+1' for '7 days' -> 14. */
export function unitsNeeded(pattern: string, duration: string) {
  if (!/^\s*\d+(\s*\+\s*\d+)+\s*$/.test(pattern || "")) return 0;
  const perDay = (pattern.match(/\d+/g) ?? []).reduce((s, x) => s + Number(x), 0);
  const m = /(\d+)\s*(day|week|month)/i.exec(duration || "");
  if (!m) return 0;
  return perDay * Number(m[1]) * ({ day: 1, week: 7, month: 30 } as Record<string, number>)[m[2].toLowerCase()];
}

/**
 * Same as Python's round(x, 2): an exact half goes to the even digit
 * (2.125 -> 2.12), where toFixed(2) would give 2.13.
 */
export function round2(x: number): number {
  const [int, frac] = Math.abs(x).toFixed(70).split("."); // exact decimal digits of the number
  let cents = BigInt(int + frac.slice(0, 2));
  const rest = frac.slice(2);
  if (rest[0] > "5" || (rest[0] === "5" && /[1-9]/.test(rest.slice(1)))) cents += BigInt(1);
  else if (rest[0] === "5" && cents % BigInt(2) === BigInt(1)) cents += BigInt(1);
  return (x < 0 ? -1 : 1) * (Number(cents) / 100);
}

function findBrand(idx: Index, name: string, strength: string, form: string): Brand | null {
  const lower = name.toLowerCase();
  let rows = idx.brands.filter((b) => b.lower === lower).slice(0, 20);
  if (rows.length === 0) {
    const qg = trigrams(name);
    const fuzzy = idx.brands
      .map((b) => ({ b, sim: similarity(gramsOf(b), qg) }))
      .filter((x) => x.sim > THRESHOLD);
    rows = sortBy(fuzzy, (x) => [-x.sim]).slice(0, 20).map((x) => x.b);
  }
  if (rows.length === 0) return null;
  const wantStrength = digits(strength);
  const wantForm = (form || "").toLowerCase();
  const fit = (b: Brand) => {
    const g = idx.groups.get(b.group)!;
    return [
      wantStrength.length > 0 && sameList(digits(g.strength), wantStrength) ? 1 : 0,
      wantForm !== "" && g.form.toLowerCase().includes(wantForm) ? 1 : 0,
    ];
  };
  // Python max(): the first row with the best fit
  let best = rows[0];
  let bestFit = fit(best);
  for (const b of rows.slice(1)) {
    const f = fit(b);
    if (f[0] > bestFit[0] || (f[0] === bestFit[0] && f[1] > bestFit[1])) {
      best = b;
      bestFit = f;
    }
  }
  return best;
}

function asOption(b: Brand, date: string): Option {
  return {
    brand_id: b.id,
    brand: b.name,
    manufacturer: b.maker,
    price: round2(b.price),
    unit: b.unit,
    pack_price: b.unitPrice,
    pack_label: b.unitLabel,
    source: b.source,
    date: b.date ?? date,
  };
}

function rank(options: Brand[], prescribed: Brand, noSubstitute: boolean) {
  const prices = options.map((o) => o.price);
  const hi = Math.max(...prices);
  const lo = Math.min(...prices);
  const score = (o: Brand) => {
    const priceScore = hi === lo ? 1.0 : (hi - o.price) / (hi - lo);
    const quality = QUALITY[o.tier] ?? 0.3;
    const avail = o.availability || 1.0;
    return W_PRICE * priceScore + W_QUALITY * quality + W_AVAIL * avail;
  };
  let cheapest = options[0];
  let best = options[0];
  let recommended = options[0];
  let bestScore = score(options[0]);
  for (const o of options.slice(1)) {
    if (o.price < cheapest.price) cheapest = o;
    const ot = o.tier || 3;
    const bt = best.tier || 3;
    if (ot < bt || (ot === bt && o.price < best.price)) best = o;
    const s = score(o);
    if (s > bestScore) {
      recommended = o;
      bestScore = s;
    }
  }
  return { cheapest, best, recommended: noSubstitute ? prescribed : recommended };
}

export async function offlineAlternatives(medicines: ScannedMedicine[]): Promise<AlternativesResponse> {
  const idx = await index();
  const date = idx.meta.dataset_date;
  const results: MedicineResult[] = [];
  let total = 0;

  for (const m of medicines) {
    const name = m.matched_brand || m.brand_name;
    const brand = findBrand(idx, name, m.strength, m.dosage_form);
    if (!brand) {
      results.push({ input: name, found: false });
      continue;
    }
    const group = idx.groups.get(brand.group)!;
    let options = (idx.byGroup.get(brand.group) ?? []).filter((o) => o.price > 0);
    const prescribed = options.find((o) => o.id === brand.id);
    if (!prescribed) {
      results.push({ input: name, found: false, reason: "No price for this brand" });
      continue;
    }
    options = options.filter((o) => o.unit === prescribed.unit);
    const picks = rank(options, prescribed, group.noSubstitute);

    let qty: number;
    if (prescribed.unit === "per unit") qty = unitsNeeded(m.dose_pattern, m.duration) || 1;
    else {
      const size = digits(prescribed.unitLabel || "");
      qty = size.length ? Number(size[0]) : 1;
    }
    const saving = Math.max((prescribed.price - picks.recommended.price) * qty, 0);
    total += saving;

    results.push({
      input: name,
      found: true,
      generic: group.generic,
      strength: group.strength,
      dosage_form: group.form,
      no_substitute: group.noSubstitute,
      quantity: qty,
      prescribed: asOption(prescribed, date),
      cheapest: asOption(picks.cheapest, date),
      best: asOption(picks.best, date),
      recommended: asOption(picks.recommended, date),
      all_options: sortBy(options, (o) => [o.price]).map((o) => asOption(o, date)),
      saving: round2(saving),
    });
  }
  return { total_saving: round2(total), medicines: results, offline: true };
}

// ---------------------------------------------------------------------------
// Live prices this phone has already seen online. Offline search uses them
// instead of the older dataset price, so offline answers stay up to date.
// ---------------------------------------------------------------------------

const LIVE_KEY = "pco_live_prices";
const LIVE_MAX = 3000;
// brand_id -> [compare price, compare unit, pack price, pack label, date]
type LiveEntry = [number, string, number, string, string];
let liveSeen = ""; // the stored value last applied to the index

function readLive(): Record<string, LiveEntry> {
  try {
    return JSON.parse(localStorage.getItem(LIVE_KEY) || "{}");
  } catch {
    return {};
  }
}

/** Keep the live (MedEx) prices from an online answer. */
export function rememberLivePrices(data: AlternativesResponse) {
  if (data.offline) return;
  const live = readLive();
  let changed = false;
  for (const m of data.medicines) {
    if (!m.found) continue;
    for (const o of [m.prescribed, m.cheapest, m.best, m.recommended, ...m.all_options]) {
      if (o.source !== "live" || !o.date) continue;
      const old = live[o.brand_id];
      if (old && old[4] >= o.date) continue;
      live[o.brand_id] = [o.price, o.unit, o.pack_price, o.pack_label, o.date];
      changed = true;
    }
  }
  if (!changed) return;
  const keep = Object.entries(live).sort((a, b) => b[1][4].localeCompare(a[1][4])).slice(0, LIVE_MAX);
  try {
    localStorage.setItem(LIVE_KEY, JSON.stringify(Object.fromEntries(keep)));
  } catch {}
}

function applyLivePrices(idx: Index) {
  let raw = "";
  try {
    raw = localStorage.getItem(LIVE_KEY) || "";
  } catch {}
  if (!raw || raw === liveSeen) return;
  liveSeen = raw;
  const live = readLive();
  for (const b of idx.brands) {
    const e = live[b.id];
    if (!e || e[0] <= 0) continue;
    if (b.date && b.date >= e[4]) continue; // the list already has a newer price
    [b.price, b.unit, b.unitPrice, b.unitLabel, b.date] = e;
    b.source = "live";
  }
}
