"use client";

import { Icon, stagger } from "./ui";
import { describeDose, type ScannedMedicine } from "@/lib/api";
import { useT } from "@/lib/i18n";

export default function ConfirmScreen({
  medicines,
  imageUrl,
  setMedicines,
  onEdit,
  onAdd,
  onViewImage,
  onConfirm,
  error,
}: {
  medicines: ScannedMedicine[];
  imageUrl: string | null;
  setMedicines: (m: ScannedMedicine[]) => void;
  onEdit: (index: number) => void;
  onAdd: () => void;
  onViewImage: () => void;
  onConfirm: () => void;
  error: string | null;
}) {
  const { t } = useT();
  const update = (i: number, m: ScannedMedicine) => setMedicines(medicines.map((x, j) => (j === i ? m : x)));
  const remove = (i: number) => setMedicines(medicines.filter((_, j) => j !== i));
  const unresolved = medicines.filter((m) => m.status === "red").length;
  const toCheck = medicines.filter((m) => m.status !== "green").length;

  return (
    <div className="flex flex-col gap-3">
      {imageUrl && (
        <button type="button" onClick={onViewImage}
          className="rise flex items-center gap-3 rounded-[20px] border border-teal-100 bg-white p-2.5 text-left">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt="" className="h-13 w-13 rounded-lg bg-slate-200 object-cover" />
          <span className="flex flex-1 flex-col">
            <span className="font-semibold">{t("View prescription")}</span>
            <span className="text-xs text-slate-600">{t("Compare the photo with what we read")}</span>
          </span>
          <Icon name="chev" className="text-slate-500" />
        </button>
      )}

      <p className="text-sm font-medium text-slate-600">
        {toCheck === 0
          ? t("Check the list, then confirm.")
          : t(toCheck === 1 ? "{n} of {total} needs your attention." : "{n} of {total} need your attention.", {
              n: toCheck,
              total: medicines.length,
            })}
      </p>

      {medicines.map((m, i) => {
        const tone = m.status === "amber" ? "border-amber-400 bg-amber-50/60" : m.status === "red" ? "border-red-500 bg-red-50/60" : "border-teal-100 bg-teal-50/60";
        return (
          <div key={i} style={stagger(i + 1)} className={`rise flex flex-col gap-2.5 rounded-[20px] border-2 p-3.5 ${tone}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <p className="text-[16px] font-extrabold">
                  {m.status === "red" ? t("Could not read") : `${m.matched_brand || m.brand_name} ${m.strength}`}
                </p>
                <p className="text-[13px] text-slate-600">{describeDose(m, t)}</p>
                {m.raw_text && <p className="text-xs italic text-slate-500">{t("Read as: {text}", { text: m.raw_text })}</p>}
              </div>
              {/* Only medicines that need attention get a badge */}
              {m.status === "green" && (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-teal-100 px-2.5 py-1 text-xs font-bold text-teal-800">
                  <Icon name="check" size={13} /> {t("Sure")}
                </span>
              )}
              {m.status === "amber" && (
                <span className="shrink-0 rounded-full bg-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-900">{t("Check")}</span>
              )}
              {m.status === "red" && (
                <span className="shrink-0 rounded-full bg-red-700 px-2.5 py-1 text-xs font-bold text-white">{t("Fix")}</span>
              )}
            </div>

            {m.status === "amber" && (
              <div className="flex items-center gap-2.5 rounded-2xl bg-white p-2.5 text-sm">
                <span className="flex-1">
                  {t("Did you mean")} <b>{m.matched_brand}</b>?
                </span>
                <button type="button" onClick={() => update(i, { ...m, status: "green" })}
                  className="min-h-9 rounded-full bg-amber-600 px-4 text-[13px] font-bold text-white">
                  {t("Yes")}
                </button>
              </div>
            )}

            <div className="flex gap-5 text-sm font-semibold">
              <button type="button" onClick={() => onEdit(i)} className="flex min-h-9 items-center gap-1.5 text-teal-700">
                <Icon name="edit" size={16} /> {m.status === "red" ? t("Choose medicine") : t("Edit")}
              </button>
              <button type="button" onClick={() => remove(i)} className="flex min-h-9 items-center gap-1.5 text-red-700">
                <Icon name="trash" size={16} /> {t("Remove")}
              </button>
            </div>
          </div>
        );
      })}

      <button type="button" onClick={onAdd}
        className="flex min-h-12 items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-teal-300 font-bold text-teal-700 hover:bg-teal-50">
        <Icon name="plus" size={20} /> {t("Add a medicine")}
      </button>

      {error && <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">{error}</div>}

      {/* Stays at the bottom of the screen while the list scrolls */}
      <div className="safe-bottom-lg sticky bottom-0 z-10 -mx-5 -mb-5 border-t border-teal-100 bg-white/95 px-5 pt-3 backdrop-blur">
        <button type="button" disabled={medicines.length === 0 || unresolved > 0} onClick={onConfirm}
          className="min-h-13 w-full rounded-full bg-teal-700 text-base font-bold text-white shadow-lg shadow-teal-700/20 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none">
          {unresolved > 0
            ? t(unresolved > 1 ? "Fix {n} cards to continue" : "Fix {n} card to continue", { n: unresolved })
            : t(medicines.length === 1 ? "Confirm {n} medicine" : "Confirm {n} medicines", { n: medicines.length })}
        </button>
      </div>
    </div>
  );
}
