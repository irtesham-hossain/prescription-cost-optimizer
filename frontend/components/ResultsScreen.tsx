"use client";

import { useState } from "react";
import { AdSlot, Icon } from "./ui";
import LiveNote from "./LiveNote";
import { useT } from "@/lib/i18n";
import { LIVE_IDLE, type LiveProgress } from "@/lib/useLivePrices";
import { taka, type AlternativesResponse, type MedicineResult, type Option } from "@/lib/api";

type Pick = "prescribed" | "cheapest" | "best" | "recommended";
type T = (text: string, vars?: Record<string, string | number>) => string;

const TAGS: { key: Pick; label: string; style: string }[] = [
  { key: "cheapest", label: "Cheapest", style: "bg-teal-700 text-white" },
  { key: "best", label: "Best", style: "bg-slate-700 text-white" },
  { key: "recommended", label: "Recommended", style: "bg-amber-400 text-slate-900" },
  { key: "prescribed", label: "Prescribed", style: "bg-slate-200 text-slate-800" },
];

type Found = Extract<MedicineResult, { found: true }>;

/** "per unit" / "per ml" in the chosen language (the unit itself stays as in the data) */
export function unitLabel(unit: string, t: T) {
  if (unit === "per unit") return t("per unit");
  return unit.startsWith("per ") ? t("per {unit}", { unit: unit.slice(4) }) : unit;
}

function priceSource(o: Option, t: T, date: (d: string) => string) {
  const from = o.source === "live" ? t("Price from MedEx (live)") : t("Price from dataset");
  return o.date ? `${from}, ${date(o.date)}` : from;
}

function OptionRow({
  tag,
  option,
  selected,
  onSelect,
}: {
  tag: (typeof TAGS)[number];
  option: Option;
  selected: boolean;
  onSelect: () => void;
}) {
  const { t } = useT();
  return (
    <button
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex w-full items-center justify-between gap-2 rounded-lg border-2 px-2.5 py-2 text-left text-sm ${
        selected ? "border-teal-700 bg-teal-50" : "border-transparent hover:bg-slate-50"
      }`}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${tag.style}`}>{t(tag.label)}</span>
        <span className="min-w-0">
          <span className="font-semibold">{option.brand}</span>
          <span className="block text-xs text-slate-500">{option.manufacturer}</span>
        </span>
      </span>
      <span className="shrink-0 text-right font-semibold">
        {taka(option.price)}
        <span className="block text-[11px] font-normal text-slate-500">
          {unitLabel(option.unit, t)}
          {option.source === "live" && <span className="ml-1 font-semibold text-teal-700">{t("live")}</span>}
        </span>
      </span>
    </button>
  );
}

function MedicineCard({ m, pick, setPick }: { m: Found; pick: Pick; setPick: (p: Pick) => void }) {
  const { t, date } = useT();
  const [showAll, setShowAll] = useState(false);
  const chosen = m[pick];
  const saving = Math.max((m.prescribed.price - chosen.price) * m.quantity, 0);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="mb-2">
        <p className="font-semibold">
          {m.prescribed.brand} {m.strength}
        </p>
        <p className="text-xs text-slate-500">
          {m.generic}, {m.dosage_form}
        </p>
      </div>

      {m.no_substitute && (
        <div className="mb-2 rounded-lg border border-amber-400 bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
          <b>{t("Ask your doctor first.")}</b> {t("Switching brand is not advised for this medicine.")}
        </div>
      )}

      <div className="space-y-1">
        {TAGS.map((tag) => (
          <OptionRow key={tag.key} tag={tag} option={m[tag.key]} selected={pick === tag.key} onSelect={() => setPick(tag.key)} />
        ))}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500">
        <span>{priceSource(m.prescribed, t, date)}</span>
        {saving > 0 && <span className="shrink-0 font-semibold text-teal-700">{t("Save {amount}", { amount: taka(saving) })}</span>}
      </div>

      <button onClick={() => setShowAll(!showAll)} className="mt-2 text-xs font-semibold text-teal-700">
        {showAll ? t("Hide") : t("See all {n} brands", { n: m.all_options.length })}
      </button>
      {showAll && (
        <ul className="mt-2 max-h-64 overflow-y-auto border-t border-slate-100 text-sm">
          {m.all_options.map((o) => (
            <li key={o.brand_id} className="flex justify-between gap-2 border-b border-slate-100 py-1.5">
              <span>
                {o.brand} <span className="text-xs text-slate-500">{o.manufacturer}</span>
              </span>
              <span className="shrink-0 font-medium">
                {taka(o.price)}
                {o.source === "live" && <span className="ml-1 text-[11px] font-semibold text-teal-700">{t("live")}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function shareText(found: Found[], picks: Pick[], saving: number, t: T) {
  const lines = found.map((m, i) => {
    const c = m[picks[i]];
    const qty = m.quantity > 1 && c.unit === "per unit" ? `, ${t("{n} tablets", { n: m.quantity })}` : "";
    return `${i + 1}. ${m.prescribed.brand} ${m.strength}: ${t("buy {brand}", { brand: `${c.brand} (${c.manufacturer})` })}${qty}`;
  });
  return [
    t("My medicine list"),
    ...lines,
    t("Possible saving: {amount}", { amount: taka(saving) }),
    t("Same generic, strength and form. Please check with the doctor or pharmacist."),
  ].join("\n");
}

export default function ResultsScreen({
  data,
  live = LIVE_IDLE,
  onSave,
  loggedIn = true,
  onLoginToSave,
  saved = false,
  onRestart,
  extra,
  askToSave = true,
}: {
  data: AlternativesResponse;
  live?: LiveProgress;
  onSave?: (label: string) => Promise<void>;
  loggedIn?: boolean;
  onLoginToSave?: (label: string) => void;
  saved?: boolean;
  onRestart?: () => void;
  /** Shown after the medicine cards (e.g. the offline list offer) */
  extra?: React.ReactNode;
  /** Open the "Save this prescription?" question straight away (after a new scan) */
  askToSave?: boolean;
}) {
  const { t } = useT();
  const found = data.medicines.filter((m): m is Found => m.found);
  const missing = data.medicines.filter((m) => !m.found);

  // Recommended is chosen by default; the user can tap another option
  const [picks, setPicks] = useState<Pick[]>(found.map(() => "recommended"));
  const [showPharmacist, setShowPharmacist] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">(saved ? "saved" : "idle");
  // After every scan, ask once whether to save it, with a label
  const [askSave, setAskSave] = useState(Boolean(onSave) && !saved && askToSave);
  const [label, setLabel] = useState("");

  const prescribedTotal = found.reduce((s, m) => s + m.prescribed.price * m.quantity, 0);
  const chosenTotal = found.reduce((s, m, i) => s + m[picks[i] ?? "recommended"].price * m.quantity, 0);
  const saving = Math.max(prescribedTotal - chosenTotal, 0);

  async function share() {
    const text = shareText(found, picks, saving, t);
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
    } catch {
      return; // user closed the share sheet
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }

  const [saveError, setSaveError] = useState<string | null>(null);

  async function save() {
    if (!loggedIn && onLoginToSave) {
      onLoginToSave(label);
      return;
    }
    if (!onSave || saveState === "saving" || saveState === "saved") return;
    setSaveState("saving");
    setSaveError(null);
    try {
      await onSave(label);
      setSaveState("saved");
      setAskSave(false);
    } catch (e) {
      setSaveError(e instanceof TypeError ? t("No internet. Saving to your account needs internet.") : (e as Error).message || t("Could not save. Try again."));
      setSaveState("error");
    }
  }

  const action = "flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-1 text-xs font-semibold text-teal-800";

  return (
    <div className="flex flex-col gap-3">
      <LiveNote live={live} />
      {data.offline && (
        <div role="status" className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <Icon name="offline" size={16} className="mt-px shrink-0" />
          {t("Worked out on this phone without internet. Prices are from the saved medicine list, not today's prices.")}
        </div>
      )}

      <div className="rounded-2xl border-2 border-teal-700 bg-teal-50 p-4 text-center">
        <p className="text-sm text-slate-600">{t("You could save")}</p>
        <p className="text-3xl font-bold text-teal-900">{taka(saving)}</p>
        <p className="text-xs text-slate-600">
          {t("Prescribed {a} · with your picks {b}", { a: taka(prescribedTotal), b: taka(chosenTotal) })}
        </p>
      </div>

      <div className={`grid gap-2 ${onSave || saved ? "grid-cols-3" : "grid-cols-2"}`}>
        <button type="button" onClick={share} className={action}>
          <Icon name="share" size={20} /> {t("Share list")}
        </button>
        <button type="button" onClick={() => setShowPharmacist(true)} className={action}>
          <Icon name="show" size={20} /> {t("Show pharmacist")}
        </button>
        {(onSave || saved) && (
          <button type="button" onClick={() => setAskSave(true)} disabled={saveState === "saved"} className={action}>
            <Icon name={saveState === "saved" ? "check" : "saved"} size={20} />
            {saveState === "saving" ? t("Saving...") : saveState === "saved" ? t("Saved") : saveState === "error" ? t("Try again") : t("Save")}
          </button>
        )}
      </div>

      {found.map((m, i) => (
        <MedicineCard
          key={i}
          m={m}
          pick={picks[i] ?? "recommended"}
          setPick={(p) => setPicks(found.map((_, j) => (j === i ? p : picks[j] ?? "recommended")))}
        />
      ))}

      {missing.map((m, i) => (
        <div key={`x${i}`} className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600">
          <b>{m.input}</b>: {t("no price or alternatives found.")}
        </div>
      ))}

      {extra}

      <p className="text-xs text-slate-600">
        {t("Prices marked live come from MedEx; others are from a past dataset snapshot and may differ in the pharmacy.")}{" "}
        {t("Always check with your doctor or pharmacist before switching.")}
      </p>

      {/* Ad sits below the comparison, never inside it */}
      <AdSlot compact text="Order these medicines from a partner pharmacy, delivered home" />

      {onRestart && (
        <button type="button" onClick={onRestart} className="min-h-12 rounded-xl bg-teal-700 font-semibold text-white">
          {t("Scan another prescription")}
        </button>
      )}

      {askSave && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/50 sm:items-center">
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-title"
            onSubmit={(e) => { e.preventDefault(); save(); }}
            className="safe-bottom-lg flex max-h-[90dvh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl"
          >
            <h2 id="save-title" className="text-lg font-bold">{t("Save this prescription?")}</h2>
            <p className="text-sm text-slate-600">
              {t("Find it later in Saved prescriptions, with your saving of {amount}.", { amount: taka(saving) })}
              {!loggedIn && ` ${t("You will log in first, then it saves straight away.")}`}
            </p>
            <label htmlFor="save-label" className="text-sm font-semibold text-slate-700">{t("Label")}</label>
            <input
              id="save-label"
              autoFocus
              value={label}
              maxLength={80}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={t("e.g. Mother's BP medicine")}
              className="min-h-12 rounded-xl border border-slate-300 px-3 text-base outline-none focus:border-teal-600"
            />
            {saveState === "error" && (
              <p role="alert" className="text-sm text-red-700">{saveError}</p>
            )}
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setAskSave(false)}
                className="min-h-12 flex-1 rounded-xl border-2 border-slate-300 font-semibold text-slate-700">
                {t("Not now")}
              </button>
              <button type="submit" disabled={saveState === "saving"}
                className="min-h-12 flex-1 rounded-xl bg-teal-700 font-semibold text-white disabled:bg-slate-300">
                {saveState === "saving" ? t("Saving...") : loggedIn ? t("Save") : t("Log in and save")}
              </button>
            </div>
          </form>
        </div>
      )}

      {showPharmacist && (
        <div role="dialog" aria-modal="true" aria-label={t("Medicine list for the pharmacist")}
          className="fixed inset-0 z-50 overflow-y-auto bg-white">
          <div className="mx-auto flex max-w-md flex-col gap-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">{t("Please give me these medicines")}</h2>
              <button type="button" aria-label={t("Close")} onClick={() => setShowPharmacist(false)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100">
                <Icon name="close" />
              </button>
            </div>
            <ol className="flex flex-col gap-3">
              {found.map((m, i) => {
                const c = m[picks[i] ?? "recommended"];
                return (
                  <li key={i} className="rounded-2xl border-2 border-slate-200 p-4">
                    <p className="text-2xl font-bold">{c.brand} {m.strength}</p>
                    <p className="text-base text-slate-700">{m.dosage_form} · {c.manufacturer}</p>
                    <p className="mt-1 text-sm text-slate-600">
                      {t("Generic: {name}", { name: m.generic })}
                      {m.quantity > 1 && c.unit === "per unit" ? ` · ${t("{n} tablets", { n: m.quantity })}` : ""}
                    </p>
                    {c.brand !== m.prescribed.brand && (
                      <p className="mt-1 text-sm text-slate-600">{t("Instead of {brand}", { brand: m.prescribed.brand })}</p>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
