"use client";

import { useEffect, useState } from "react";
import { BottomNav, Header, Icon, Page } from "@/components/ui";
import { featuredPharmacies, type FeaturedPharmacy } from "@/lib/api";
import { useT } from "@/lib/i18n";

// Optional. With a key the map shows inside the app; without one, a button opens Google Maps.
const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;

type Coords = { lat: number; lng: number };

export default function PharmacyPage() {
  const { t } = useT();
  const [coords, setCoords] = useState<Coords | null>(null);
  const [locError, setLocError] = useState(false);
  const [featured, setFeatured] = useState<FeaturedPharmacy[]>([]);

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (p) => setCoords({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setLocError(true),
      { timeout: 10000 },
    );
    featuredPharmacies().then(setFeatured).catch(() => {});
  }, []);

  const mapsSearch = coords
    ? `https://www.google.com/maps/search/pharmacy/@${coords.lat},${coords.lng},15z`
    : "https://www.google.com/maps/search/pharmacy+near+me";
  const embed = MAPS_KEY
    ? `https://www.google.com/maps/embed/v1/search?key=${MAPS_KEY}&q=pharmacy${
        coords ? `&center=${coords.lat},${coords.lng}&zoom=15` : ""}`
    : null;

  return (
    <Page>
      <Header title={t("Nearby pharmacies")} backHref="/" />

      {embed ? (
        <iframe title={t("Pharmacies near you on Google Maps")} src={embed} className="mx-5 h-72 w-[calc(100%-2.5rem)] rounded-[26px] border-0"
          loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
      ) : (
        // A drawn map (no Google key): you-are-here dot and nearby pins
        <div className="relative mx-5 h-52 overflow-hidden rounded-[26px] bg-teal-50">
          <svg aria-hidden="true" viewBox="0 0 390 210" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            <path d="M0 70 L390 95 M0 160 L390 135 M110 0 L140 210 M280 0 L255 210" stroke="#fff" strokeWidth="14" fill="none" />
            <path d="M0 22 C120 36 220 8 390 40" stroke="#ccfbf1" strokeWidth="22" fill="none" />
          </svg>
          {[[18, 30, 1], [76, 36, 2], [64, 62, 3]].map(([x, y, i]) => (
            <span key={i} className="pop absolute h-7 w-7 rounded-full border-[3px] border-white bg-amber-500 shadow"
              style={{ left: `${x}%`, top: `${y}%`, "--i": i } as React.CSSProperties} />
          ))}
          <span className="pulse-ring absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-teal-700" />
          <p className="absolute inset-x-0 bottom-3 text-center text-xs font-semibold text-teal-900">
            {t("See pharmacies around you on Google Maps.")}
          </p>
        </div>
      )}

      <section className="flex flex-1 flex-col gap-3 p-5">
        {locError && (
          <p className="text-xs text-slate-600">{t("Location is off, so the map shows a general search. Allow location for nearer results.")}</p>
        )}
        <a href={mapsSearch} target="_blank" rel="noreferrer"
          className="rise flex min-h-13 items-center justify-center gap-2 rounded-full bg-teal-700 font-bold text-white shadow-lg shadow-teal-700/20">
          <Icon name="route" size={18} /> {t("Open pharmacies in Google Maps")}
        </a>

        {featured.map((p) => (
          <article key={p.pharmacy_id} className="rise flex flex-col gap-2 rounded-[22px] border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-base font-extrabold">{p.name}</h2>
              <span className="rounded-full bg-amber-200 px-2 py-0.5 text-[11px] font-bold text-amber-950">{t("Sponsored")}</span>
            </div>
            {p.address && <p className="text-xs text-slate-600">{p.address}</p>}
            <div className="flex gap-2">
              {p.phone && (
                <a href={`tel:${p.phone}`}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-teal-200 bg-white text-sm font-bold text-teal-700">
                  <Icon name="phone" size={16} /> {t("Call")}
                </a>
              )}
              {p.latitude !== null && p.longitude !== null && (
                <a href={`https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`}
                  target="_blank" rel="noreferrer"
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-teal-700 text-sm font-bold text-white">
                  <Icon name="route" size={16} /> {t("Directions")}
                </a>
              )}
            </div>
          </article>
        ))}

        <p className="text-xs text-slate-500">
          {t("Sponsored pharmacies pay to be shown here. They never change the medicine prices or rankings.")}
        </p>
      </section>
      <BottomNav />
    </Page>
  );
}
