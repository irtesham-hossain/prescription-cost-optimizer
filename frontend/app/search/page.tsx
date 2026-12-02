"use client";

import { useRef, useState } from "react";
import { BottomNav, Header, Page } from "@/components/ui";
import SearchBox from "@/components/SearchBox";
import LiveNote from "@/components/LiveNote";
<<<<<<< HEAD
=======
import OfflineOffer from "@/components/OfflineOffer";
import { unitLabel } from "@/components/ResultsScreen";
>>>>>>> b371fc3 (bangla and Offline)
import {
  getAlternatives,
  manualMedicine,
  taka,
  type MedicineResult,
  type SearchResult,
} from "@/lib/api";
<<<<<<< HEAD
=======
import { useT } from "@/lib/i18n";
>>>>>>> b371fc3 (bangla and Offline)
import { useLivePrices } from "@/lib/useLivePrices";

type Found = Extract<MedicineResult, { found: true }>;

export default function SearchPage() {
  const { t, date } = useT();
  const [picked, setPicked] = useState<SearchResult | null>(null);
  const [offline, setOffline] = useState(false);
  const [result, setResult] = useState<Found | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "notfound" | "error">("idle");
  const [showAll, setShowAll] = useState(false);
  const pickedRef = useRef<SearchResult | null>(null);

  // Today's MedEx price for every brand of this medicine, checked in the background
  const { progress: live, start: startLive, stop: stopLive } = useLivePrices(async () => {
    if (!pickedRef.current) return null;
    const data = await getAlternatives([manualMedicine(pickedRef.current)]);
    if (data.medicines[0]?.found) setResult(data.medicines[0]);
    return data;
  });

  async function load(r: SearchResult) {
    stopLive();
    pickedRef.current = r;
    setPicked(r);
    setResult(null);
    setShowAll(false);
    setStatus("loading");
    try {
      const med = [manualMedicine(r)];
      const data = await getAlternatives(med);
      const m = data.medicines[0];
      if (!m?.found) { setStatus("notfound"); return; }
      setOffline(Boolean(data.offline));
      setResult(m);
      setStatus("idle");
      startLive(data);
    } catch {
      setStatus("error");
    }
  }

  const cheaper = result ? result.all_options.filter((o) => o.price < result.prescribed.price) : [];
  const shown = showAll ? cheaper : cheaper.slice(0, 5);

  return (
    <Page>
      <Header title={t("Search medicine price")} backHref="/" />
      <section className="flex flex-1 flex-col gap-3 p-5">
        <SearchBox autoFocus onPick={load} placeholder={t("Type a medicine name, e.g. Napa")} />

        {status === "loading" && <p className="text-sm text-slate-600">{t("Finding the price...")}</p>}
        {status === "notfound" && picked && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{t("No price found for {name}.", { name: picked.brand_name })}</p>
        )}
        {status === "error" && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {t("Could not reach the server. Check your internet and try again.")}
          </p>
        )}

        {result && (
          <>
            <LiveNote live={live} />
<<<<<<< HEAD
=======
            {offline && (
              <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {t("Worked out on this phone without internet. Prices are from the saved medicine list, not today's prices.")}
              </p>
            )}
>>>>>>> b371fc3 (bangla and Offline)
            <div className="flex flex-col gap-1.5 rounded-2xl border border-slate-200 bg-white p-4">
              <span className="text-xs text-slate-600">{t("You searched")}</span>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xl font-bold">{result.prescribed.brand} {result.strength}</span>
                <span className="text-xl font-bold">{taka(result.prescribed.price)}</span>
              </div>
              <div className="flex justify-between gap-3 text-xs text-slate-600">
                <span>{result.generic} · {result.dosage_form} · {result.prescribed.manufacturer}</span>
                <span className="shrink-0">{unitLabel(result.prescribed.unit, t)}</span>
              </div>
              <span className="text-[11px] text-slate-500">
                {result.prescribed.source === "live" ? t("Price from MedEx (live)") : t("Price from dataset")}
                {result.prescribed.date ? `, ${date(result.prescribed.date)}` : ""}
              </span>
              {result.no_substitute && (
                <p className="mt-1 rounded-lg border border-amber-400 bg-amber-50 p-2 text-xs text-amber-900">
                  <b>{t("Ask your doctor first.")}</b> {t("Switching brand is not advised for this medicine.")}
                </p>
              )}
            </div>

            <h2 className="text-sm font-semibold">
              {cheaper.length ? t("Same generic, cheaper ({n})", { n: cheaper.length }) : t("This is already the cheapest brand")}
            </h2>
            {cheaper.length > 0 && (
              <ul className="rounded-2xl border border-slate-200 bg-white px-3.5">
                {shown.map((o) => (
                  <li key={o.brand_id} className="flex items-center gap-2.5 border-b border-slate-100 py-2.5 last:border-0">
                    <span className="flex flex-1 flex-col">
                      <span className="text-sm font-semibold">{o.brand}</span>
                      <span className="text-xs text-slate-600">{o.manufacturer}</span>
                    </span>
                    {o.brand_id === result.cheapest.brand_id && (
                      <span className="rounded-full bg-teal-700 px-2 py-0.5 text-[11px] font-bold text-white">{t("Cheapest")}</span>
                    )}
                    {o.brand_id === result.best.brand_id && (
                      <span className="rounded-full bg-slate-700 px-2 py-0.5 text-[11px] font-bold text-white">{t("Best")}</span>
                    )}
                    <span className="shrink-0 text-right text-sm font-bold">
                      {taka(o.price)}
<<<<<<< HEAD
                      {o.source === "live" && <span className="block text-[11px] font-semibold text-teal-700">live</span>}
=======
                      {o.source === "live" && <span className="block text-[11px] font-semibold text-teal-700">{t("live")}</span>}
>>>>>>> b371fc3 (bangla and Offline)
                    </span>
                  </li>
                ))}
                {cheaper.length > 5 && (
                  <li>
                    <button type="button" onClick={() => setShowAll(!showAll)}
                      className="min-h-11 w-full text-left text-sm font-semibold text-teal-700">
                      {showAll ? t("Show fewer") : t("See all {n} cheaper brands", { n: cheaper.length })}
                    </button>
                  </li>
                )}
              </ul>
            )}
            <OfflineOffer />
          </>
        )}
      </section>
      <BottomNav />
    </Page>
  );
}
