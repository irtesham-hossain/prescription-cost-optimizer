"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AccountChip from "@/components/AccountChip";
import LangToggle from "@/components/LangToggle";
import { AdSlot, BottomNav, Icon, Page, Wave, stagger } from "@/components/ui";
import { listHistory, type HistoryItem } from "@/lib/history";
import { taka } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { useOnline } from "@/lib/useOnline";

const ROWS = [
  { href: "/search", title: "Search medicine price", icon: "search" },
  { href: "/pharmacy", title: "Nearby pharmacies", icon: "pin" },
];

// Light colours for the sideways scan cards, in turn
const CARD = ["bg-teal-100 text-teal-950", "bg-amber-100 text-amber-950", "bg-slate-100 text-slate-900"];

export default function Home() {
  const { t, date, time } = useT();
  const online = useOnline();
  const [recent, setRecent] = useState<HistoryItem[] | null>(null);

  useEffect(() => {
    listHistory().then((h) => setRecent(h.slice(0, 6))).catch(() => setRecent([]));
  }, []);

  return (
    <Page>
      <div className="relative overflow-hidden bg-teal-700 px-5 pb-12 pt-4 text-white">
        {/* floating capsule */}
        <span aria-hidden="true" className="bob absolute -right-5 top-20 h-10 w-28 rounded-full bg-[linear-gradient(90deg,#5eead4_50%,#fef3c7_50%)] opacity-90" />
        <div className="relative flex items-center justify-between gap-2">
          <p className="rise text-sm font-semibold text-teal-100" style={stagger(0)}>Prescription Cost Optimizer</p>
          <div className="rise flex shrink-0 items-center gap-2" style={stagger(1)}>
            <LangToggle />
            <AccountChip />
          </div>
        </div>
        <h1 className="rise relative mt-5 max-w-[17rem] text-[28px] font-extrabold leading-[1.1] tracking-tight" style={stagger(2)}>
          {t("Pay less for the same medicine")}
        </h1>
        <p className="rise relative mt-2 text-sm text-teal-100" style={stagger(3)}>
          {t("Same generic, same strength, same form. Cheaper brand.")}
        </p>
        <Wave moving />
      </div>

      <div className="flex flex-1 flex-col gap-2.5 px-4 pb-4">
        {online ? (
          <Link href="/scan" className="rise flex items-center gap-3.5 rounded-[22px] bg-teal-900 p-4 text-white" style={stagger(4)}>
            <span className="text-xs font-extrabold text-teal-300">01</span>
            <span className="flex flex-1 flex-col">
              <span className="text-lg font-extrabold leading-tight">{t("Scan prescription")}</span>
              <span className="text-xs text-teal-100">{t("Take a photo and find cheaper brands")}</span>
            </span>
            <span className="pulse-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-300 text-teal-900">
              <Icon name="scan" />
            </span>
          </Link>
        ) : (
          <div aria-disabled="true" className="rise flex items-center gap-3.5 rounded-[22px] bg-slate-100 p-4 text-slate-500" style={stagger(4)}>
            <span className="text-xs font-extrabold">01</span>
            <span className="flex flex-1 flex-col">
              <span className="text-lg font-extrabold leading-tight">{t("Scan prescription")}</span>
              <span className="text-xs">{t("Needs internet")}</span>
            </span>
            <Icon name="offline" />
          </div>
        )}

        {ROWS.map((r, i) => (
          <Link key={r.href} href={r.href}
            className="rise flex items-center gap-3.5 rounded-[22px] border border-teal-100 bg-teal-50 p-4" style={stagger(5 + i)}>
            <span className="text-xs font-extrabold text-teal-700">0{i + 2}</span>
            <span className="flex-1 text-[16px] font-bold">{t(r.title)}</span>
            <Icon name={r.icon} className="text-teal-700" />
          </Link>
        ))}

        {/* Recent scans from the history on this phone */}
        {recent && recent.length > 0 && (
          <>
            <div className="rise mt-2 flex items-center justify-between" style={stagger(7)}>
              <h2 className="text-base font-extrabold">{t("Recent")}</h2>
              <Link href="/saved" className="min-h-9 py-2 text-sm font-bold text-teal-700">{t("See all")}</Link>
            </div>
            <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
              {recent.map((h, i) => (
                <Link key={h.id} href={`/saved?open=${encodeURIComponent(h.id)}`}
                  className={`slide-in flex w-40 shrink-0 flex-col gap-1.5 rounded-[20px] p-3.5 ${CARD[i % CARD.length]}`} style={stagger(8 + i)}>
                  <span className="flex items-center gap-1 text-[11px] font-semibold opacity-75">
                    <Icon name={h.kind === "search" ? "search" : "scan"} size={12} />
                    {date(h.created_at)} · {time(h.created_at)}
                  </span>
                  <span className="line-clamp-2 text-sm font-extrabold leading-tight">{h.title}</span>
                  {h.total_saving > 0 && (
                    <span className="mt-auto self-start rounded-full bg-teal-700 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      {t("Save {amount}", { amount: taka(h.total_saving) })}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </>
        )}

        <div className="rise mt-1" style={stagger(9)}>
          <AdSlot compact text="Banner space for health partners: diagnostic labs, health checkups, insurance" />
        </div>
      </div>

      <BottomNav />
    </Page>
  );
}
