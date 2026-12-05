"use client";

import { useT } from "@/lib/i18n";
import type { LiveProgress } from "@/lib/useLivePrices";

/** Progress of the MedEx price check, shown above the comparison. */
export default function LiveNote({ live, search = false }: { live: LiveProgress; search?: boolean }) {
  const { t } = useT();
  if (live.phase === "idle") return null;

  if (live.phase === "checking") {
    const pct = live.total ? Math.round((live.done / live.total) * 100) : 0;
    return (
      <div role="status" className="flex flex-col gap-1.5 rounded-2xl bg-teal-50 px-3.5 py-2.5 text-xs text-slate-700">
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-slate-300 border-t-teal-700" />
          {t("Checking today's prices on MedEx: {done} of {total}", { done: live.done, total: live.total })}
        </span>
        <span className="h-1.5 overflow-hidden rounded-full bg-teal-100" aria-hidden="true">
          <span className="block h-full rounded-full bg-teal-600 transition-all" style={{ width: `${pct}%` }} />
        </span>
        <span className="text-slate-500">
          {search
            ? t("This medicine and the cheaper brands shown below. Prices update as they come in.")
            : t("Prescribed, Cheapest, Best and Recommended of each medicine. The saving updates as prices come in.")}
        </span>
      </div>
    );
  }

  if (live.phase === "failed") {
    return (
      <div role="status" className="rounded-2xl bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
        {t("Could not get today's prices. Showing dataset prices.")}
      </div>
    );
  }

  const all = live.done >= live.total;
  return (
    <div role="status" className={`rounded-2xl px-3.5 py-2.5 text-xs ${all ? "bg-teal-50 text-teal-800" : "bg-amber-50 text-amber-900"}`}>
      {all
        ? search
          ? t("Prices marked live are from MedEx today.")
          : t("Prescribed, Cheapest, Best and Recommended prices are from MedEx today. Other brands under See all use dataset prices unless marked live.")
        : live.failed
          ? t("{done} of {total} pick prices are from MedEx today. The rest ({failed} could not be checked) show dataset prices.", {
              done: live.done,
              total: live.total,
              failed: live.failed,
            })
          : t("{done} of {total} pick prices are from MedEx today. The rest show dataset prices.", { done: live.done, total: live.total })}
    </div>
  );
}
