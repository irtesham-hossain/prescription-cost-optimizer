"use client";

import { Icon, stagger } from "./ui";
import { useT } from "@/lib/i18n";

/** Shown while the photo is being read. No time is promised. */
export default function Scanning({ imageUrl }: { imageUrl: string | null }) {
  const { t } = useT();
  const steps = [
    { label: "Photo received", done: true },
    { label: "Reading the medicines", active: true },
    { label: "Matching with our medicine list" },
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="pop relative overflow-hidden rounded-[26px] bg-teal-900 p-3">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt={t("Your prescription")} className="max-h-[34dvh] w-full rounded-2xl object-contain" />
        ) : (
          <div className="h-48" />
        )}
        <span aria-hidden="true" className="sweep absolute inset-x-4 h-[3px] rounded-full bg-teal-300 shadow-[0_0_16px_4px_rgba(94,234,212,0.6)]" />
      </div>
      <p className="rise text-center text-lg font-extrabold" style={stagger(1)}>{t("Reading your prescription...")}</p>
      <ul className="flex flex-col gap-3 rounded-[22px] border border-teal-100 bg-teal-50 p-4">
        {steps.map((s, i) => (
          <li key={s.label} style={stagger(2 + i)}
            className={`rise flex items-center gap-2.5 text-sm ${s.done || s.active ? "font-semibold text-slate-900" : "text-slate-500"}`}>
            <span className={`flex h-6 w-6 items-center justify-center rounded-full ${
              s.done ? "bg-teal-700 text-white" : s.active ? "bg-amber-100" : "bg-white"}`}>
              {s.done && <Icon name="check" size={14} />}
              {s.active && <span className="h-2 w-2 animate-pulse rounded-full bg-amber-600" />}
            </span>
            {t(s.label)}
          </li>
        ))}
      </ul>
    </div>
  );
}
