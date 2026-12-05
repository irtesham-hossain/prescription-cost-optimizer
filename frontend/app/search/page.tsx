"use client";

import { useRef, useState } from "react";
import { BottomNav, Header, Icon, Page, stagger } from "@/components/ui";
import SearchBox from "@/components/SearchBox";
import LiveNote from "@/components/LiveNote";
import OfflineOffer from "@/components/OfflineOffer";
<<<<<<< HEAD
import { unitLabel } from "@/components/ResultsScreen";
=======
import { LiveTag, unitLabel } from "@/components/ResultsScreen";
>>>>>>> a239f90 (New Frontend)
import {
  getAlternatives,
  manualMedicine,
  taka,
  type AlternativesResponse,
  type MedicineResult,
  type SearchResult,
} from "@/lib/api";
import { useT } from "@/lib/i18n";
import { useLivePrices } from "@/lib/useLivePrices";
import { saveToHistory } from "@/lib/history";

type Found = Extract<MedicineResult, { found: true }>;

export default function SearchPage() {
  const { t, date } = useT();
  const [picked, setPicked] = useState<SearchResult | null>(null);
  const [offline, setOffline] = useState(false);
  const [result, setResult] = useState<Found | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "notfound" | "error">("idle");
  const [showAll, setShowAll] = useState(false);
  const pickedRef = useRef<SearchResult | null>(null);
  const historyId = useRef<string | null>(null);

  // Keep this search in the history on the phone (updated when live prices arrive)
  function remember(med: ReturnType<typeof manualMedicine>[], data: AlternativesResponse) {
    if (data.offline) return; // offline answers aren't kept: they may be older prices
    saveToHistory(med, data, historyId.current ?? undefined, "search")
      .then((id) => { if (id) historyId.current = id; })
      .catch(() => {});
  }

  // Today's MedEx price for every brand of this medicine, checked in the background
  const { progress: live, start: startLive, stop: stopLive } = useLivePrices(async () => {
    if (!pickedRef.current) return null;
    const med = [manualMedicine(pickedRef.current)];
    const data = await getAlternatives(med);
    if (data.medicines[0]?.found) { setResult(data.medicines[0]); remember(med, data); }
    return data;
  });

  async function load(r: SearchResult) {
    stopLive();
    pickedRef.current = r;
    historyId.current = null;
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
      remember(med, data);
      // Today's price for the picks and the cheaper brands shown first
      const shownFirst = m.all_options.filter((o) => o.price < m.prescribed.price).slice(0, 5).map((o) => o.brand_id);
      startLive(data, shownFirst);
    } catch {
      setStatus("error");
    }
  }

  const cheaper = result ? result.all_options.filter((o) => o.price < result.prescribed.price) : [];
  const shown = showAll ? cheaper : cheaper.slice(0, 5);

  return (
    <Page>
      <Header title={t("Search medicine price")} backHref="/">
        <SearchBox autoFocus onPick={load} placeholder={t("Type a medicine name, e.g. Napa")} />
      </Header>
      <section className="flex flex-1 flex-col gap-3 px-5 pb-5 pt-1">
        {status === "idle" && !result && (
          <div className="rise flex flex-col items-center gap-2 px-6 py-10 text-center text-slate-500">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-teal-700"><Icon name="search" size={26} /></span>
            <p className="text-sm">{t("Type at least 2 letters of a brand name to see its price and cheaper brands.")}</p>
          </div>
        )}

        {status === "loading" && (
          <p className="flex items-center gap-2 text-sm text-slate-600">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal-100 border-t-teal-700" /> {t("Finding the price...")}
          </p>
        )}
        {status === "notfound" && picked && (
          <p className="rounded-2xl bg-amber-50 p-3.5 text-sm text-amber-900">{t("No price found for {name}.", { name: picked.brand_name })}</p>
        )}
        {status === "error" && (
          <p role="alert" className="rounded-2xl bg-red-50 p-3.5 text-sm text-red-800">
            {t("Could not reach the server. Check your internet and try again.")}
          </p>
        )}

        {result && (
          <>
<<<<<<< HEAD
            <LiveNote live={live} />
=======
            <LiveNote live={live} search />
>>>>>>> a239f90 (New Frontend)
            {offline && (
              <p role="status" className="rounded-2xl bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                {t("Worked out on this phone without internet. Prices are from the saved medicine list, not today's prices.")}
              </p>
            )}
<<<<<<< HEAD
            <div className="flex flex-col gap-1.5 rounded-2xl border border-slate-200 bg-white p-4">
              <span className="text-xs text-slate-600">{t("You searched")}</span>
=======
            <div className="pop flex flex-col gap-1.5 rounded-[24px] bg-teal-900 p-4 text-white">
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-300">{t("You searched")}</span>
>>>>>>> a239f90 (New Frontend)
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[22px] font-extrabold leading-tight">{result.prescribed.brand} {result.strength}</span>
                <span className="text-[22px] font-extrabold">{taka(result.prescribed.price)}</span>
              </div>
              <div className="flex justify-between gap-3 text-xs text-teal-100">
                <span>{result.generic} · {result.dosage_form} · {result.prescribed.manufacturer}</span>
                <span className="shrink-0">{unitLabel(result.prescribed.unit, t)}</span>
              </div>
              <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-teal-100">
                {result.prescribed.source === "live" && <LiveTag />}
                {result.prescribed.source === "live" ? t("Price from MedEx (live)") : t("Price from dataset")}
                {result.prescribed.date ? `, ${date(result.prescribed.date)}` : ""}
              </span>
              {result.no_substitute && (
                <p className="mt-1 rounded-2xl bg-amber-100 p-2.5 text-xs text-amber-950">
                  <b>{t("Ask your doctor first.")}</b> {t("Switching brand is not advised for this medicine.")}
                </p>
              )}
            </div>

            <h2 className="mt-1 text-base font-extrabold">
              {cheaper.length ? t("Same generic, cheaper ({n})", { n: cheaper.length }) : t("This is already the cheapest brand")}
            </h2>
            {cheaper.length > 0 && (
              <ul className="flex flex-col gap-2">
                {shown.map((o, i) => (
                  <li key={o.brand_id} style={stagger(i)}
                    className="rise flex items-center gap-2.5 rounded-[18px] border border-teal-100 bg-teal-50/60 px-3.5 py-3">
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
                    {o.brand_id === result.recommended.brand_id && (
                      <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[11px] font-bold text-amber-950">{t("Recommended")}</span>
                    )}
                    <span className="flex shrink-0 flex-col items-end gap-0.5 text-right text-sm font-extrabold text-teal-800">
                      {taka(o.price)}
<<<<<<< HEAD
                      {o.source === "live" && <span className="block text-[11px] font-semibold text-teal-700">{t("live")}</span>}
=======
                      {o.source === "live" && <LiveTag />}
>>>>>>> a239f90 (New Frontend)
                    </span>
                  </li>
                ))}
                {cheaper.length > 5 && (
                  <li>
                    <button type="button" onClick={() => setShowAll(!showAll)}
                      className="min-h-11 w-full rounded-full text-center text-sm font-bold text-teal-700 hover:bg-teal-50">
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
