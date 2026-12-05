"use client";

import { useState } from "react";
import SearchBox from "./SearchBox";
import { Icon } from "./ui";
import { manualMedicine, type ScannedMedicine } from "@/lib/api";
import { useT } from "@/lib/i18n";

const TIMES = ["Morning", "Noon", "Night"];
const MEALS = [
  { value: "before_meal", label: "Before meal" },
  { value: "after_meal", label: "After meal" },
  { value: "unknown", label: "Not sure" },
];
const UNITS = [
  { value: "days", label: "Days" },
  { value: "weeks", label: "Weeks" },
  { value: "months", label: "Months" },
  { value: "ongoing", label: "Ongoing" },
];

function parsePattern(p: string): number[] {
  const parts = (p || "").split("+").map((x) => parseInt(x.trim(), 10));
  return parts.length === 3 && parts.every((n) => !isNaN(n)) ? parts : [0, 0, 0];
}

function parseDuration(d: string): { amount: string; unit: string } {
  if (/continue|ongoing/i.test(d || "")) return { amount: "", unit: "ongoing" };
  const m = /(\d+)\s*(day|week|month)/i.exec(d || "");
  return m ? { amount: m[1], unit: m[2].toLowerCase() + "s" } : { amount: "", unit: "days" };
}

function buildDuration(amount: string, unit: string) {
  if (unit === "ongoing") return "continue";
  const n = parseInt(amount, 10);
  if (!n) return "";
  return `${n} ${n === 1 ? unit.replace(/s$/, "") : unit}`;
}

/** Edit a scanned medicine, or add a new one (initial = null). */
export default function MedicineForm({
  initial,
  onSave,
}: {
  initial: ScannedMedicine | null;
  onSave: (m: ScannedMedicine) => void;
}) {
  const { t } = useT();
  const [med, setMed] = useState<ScannedMedicine | null>(
    initial && initial.status !== "red" ? initial : null,
  );
  const [picking, setPicking] = useState(!initial || initial.status === "red");
  const [dose, setDose] = useState(parsePattern(initial?.dose_pattern ?? ""));
  const [meal, setMeal] = useState(
    MEALS.some((x) => x.value === initial?.meal_timing) ? initial!.meal_timing : "unknown",
  );
  const d0 = parseDuration(initial?.duration ?? "");
  const [amount, setAmount] = useState(d0.amount);
  const [unit, setUnit] = useState(d0.unit);

  const setCount = (i: number, delta: number) =>
    setDose(dose.map((v, j) => (j === i ? Math.min(9, Math.max(0, v + delta)) : v)));

  function save() {
    if (!med) return;
    onSave({
      ...med,
      raw_text: initial?.raw_text ?? "",
      dose_pattern: dose.some((n) => n > 0) ? dose.join("+") : "",
      meal_timing: meal,
      duration: buildDuration(amount, unit),
      status: "green",
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Medicine */}
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-slate-700">{t("Medicine")}</span>
        {picking ? (
          <>
            {initial?.raw_text && (
              <p className="text-xs italic text-slate-500">{t("Read from photo: {text}", { text: initial.raw_text })}</p>
            )}
            <SearchBox
              autoFocus
              placeholder={t("Search for the medicine...")}
              onPick={(r) => {
                setMed({ ...manualMedicine(r), raw_text: initial?.raw_text ?? "" });
                setPicking(false);
              }}
            />
          </>
        ) : (
          med && (
            <div className="flex items-center gap-2 rounded-[20px] border-2 border-teal-600 bg-teal-50 p-3">
              <span className="flex flex-1 flex-col">
                <span className="font-semibold">
                  {med.matched_brand || med.brand_name} {med.strength}
                </span>
                <span className="text-xs text-slate-600">{med.dosage_form}</span>
              </span>
              <button type="button" onClick={() => setPicking(true)} className="min-h-11 px-2 text-sm font-semibold text-teal-700">
                {t("Change")}
              </button>
            </div>
          )
        )}
      </div>

      {/* Dose */}
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-semibold text-slate-700">{t("Dose (how many each time)")}</legend>
        <div className="flex gap-2">
          {TIMES.map((time, i) => (
            <div key={time} className="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-[20px] border border-teal-100 bg-teal-50/60 px-1 py-2.5">
              <span className="text-xs font-medium text-slate-600">{t(time)}</span>
              <span className="text-2xl font-bold leading-none" aria-live="polite">{dose[i]}</span>
              <div className="mt-1 flex items-center gap-1.5">
                <button type="button" aria-label={t("Less in the {time}", { time: t(time).toLowerCase() })} onClick={() => setCount(i, -1)}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-teal-200 bg-white text-teal-700">
                  <Icon name="minus" size={16} />
                </button>
                <button type="button" aria-label={t("More in the {time}", { time: t(time).toLowerCase() })} onClick={() => setCount(i, 1)}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-teal-200 bg-white text-teal-700">
                  <Icon name="plus" size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
        <span className="text-xs text-slate-600">{t("Written as {pattern}", { pattern: dose.join("+") })}</span>
      </fieldset>

      {/* Meal */}
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-semibold text-slate-700">{t("When to take")}</legend>
        <div className="flex gap-1 rounded-full border border-teal-100 bg-teal-50 p-1">
          {MEALS.map((m) => (
            <button key={m.value} type="button" aria-pressed={meal === m.value} onClick={() => setMeal(m.value)}
              className={`min-h-10 flex-1 rounded-full text-sm font-bold transition-colors ${
                meal === m.value ? "bg-teal-700 text-white shadow-sm" : "text-teal-700"}`}>
              {t(m.label)}
            </button>
          ))}
        </div>
      </fieldset>

      {/* Duration */}
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-semibold text-slate-700">{t("For how long")}</legend>
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="duration-amount">{t("Number")}</label>
          <input id="duration-amount" inputMode="numeric" value={unit === "ongoing" ? "" : amount}
            disabled={unit === "ongoing"} onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 3))}
            placeholder="0" className="w-16 shrink-0 rounded-2xl border border-teal-100 bg-teal-50/50 px-3.5 text-base font-semibold disabled:bg-slate-100" />
          <div className="flex min-w-0 flex-1 gap-1 rounded-full border border-teal-100 bg-teal-50 p-1">
            {UNITS.map((u) => (
              <button key={u.value} type="button" aria-pressed={unit === u.value} onClick={() => setUnit(u.value)}
                className={`min-h-10 min-w-0 flex-1 rounded-full px-0.5 text-xs font-bold transition-colors ${
                  unit === u.value ? "bg-teal-700 text-white shadow-sm" : "text-teal-700"}`}>
                {t(u.label)}
              </button>
            ))}
          </div>
        </div>
      </fieldset>

      {/* Stays at the bottom of the screen while the form scrolls */}
      <div className="safe-bottom-lg sticky bottom-0 z-10 -mx-5 -mb-5 border-t border-teal-100 bg-white/95 px-5 pt-3 backdrop-blur">
        <button type="button" disabled={!med} onClick={save}
          className="min-h-13 w-full rounded-full bg-teal-700 text-base font-bold text-white shadow-lg shadow-teal-700/20 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none">
          {initial ? t("Save changes") : t("Add medicine")}
        </button>
      </div>
    </div>
  );
}
