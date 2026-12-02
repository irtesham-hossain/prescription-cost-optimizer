"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BottomNav, Header, Icon, Page } from "@/components/ui";
import { ABOUT } from "@/lib/about";
import { clearHistory, HISTORY_MAX, historyEnabled, listHistory, setHistoryEnabled } from "@/lib/history";
import { useT, type Lang } from "@/lib/i18n";
import { supabase, useUser } from "@/lib/supabase";
import { useOfflinePack } from "@/lib/useOfflinePack";
import { useOnline } from "@/lib/useOnline";

const card = "flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4";
const heading = "flex items-center gap-2 text-base font-semibold";
const primaryBtn = "flex min-h-11 items-center justify-center rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white disabled:bg-slate-300";
const outlineBtn = "flex min-h-11 items-center justify-center rounded-xl border-2 border-slate-300 px-4 text-sm font-semibold text-slate-700";

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-sm font-medium"
    >
      <span>{label}</span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-teal-700" : "bg-slate-300"}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`} />
      </span>
    </button>
  );
}

export default function SettingsPage() {
  const { t, lang, setLang, date } = useT();
  const { user, loading } = useUser();
  const online = useOnline();
  const pack = useOfflinePack();
  const [historyOn, setHistoryOn] = useState(true);
  const [historyCount, setHistoryCount] = useState<number | null>(null);

  useEffect(() => {
    setHistoryOn(historyEnabled());
    listHistory().then((h) => setHistoryCount(h.length)).catch(() => setHistoryCount(0));
  }, []);

  function toggleHistory(on: boolean) {
    setHistoryEnabled(on);
    setHistoryOn(on);
  }

  async function clearAll() {
    if (!confirm(t("Delete all scan history on this phone? This cannot be undone."))) return;
    await clearHistory();
    setHistoryCount(0);
  }

  async function removePack() {
    if (!confirm(t("Delete the offline medicine list from this phone?"))) return;
    await pack.remove();
  }

  const langs: { code: Lang; label: string }[] = [
    { code: "en", label: "English" },
    { code: "bn", label: "বাংলা" },
  ];

  return (
    <Page>
      <Header title={t("Settings")} backHref="/" />
      <section className="flex flex-1 flex-col gap-3 p-5">
        {/* Account */}
        <div className={card}>
          <h2 className={heading}>
            <Icon name="user" size={20} className="text-teal-700" /> {t("Account")}
          </h2>
          {loading ? (
            <p className="text-sm text-slate-600">{t("Loading...")}</p>
          ) : user ? (
            <>
              <p className="text-sm text-slate-700">
                {t("Logged in as")} <b className="break-all">{user.email}</b>
              </p>
              <button type="button" onClick={() => supabase.auth.signOut()} className={`${outlineBtn} border-red-700 text-red-700`}>
                {t("Log out")}
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-600">{t("Log in to keep saved prescriptions on any phone.")}</p>
              <Link href="/login?next=/settings" className={primaryBtn}>
                {t("Log in or sign up")}
              </Link>
            </>
          )}
        </div>

        {/* Language */}
        <div className={card}>
          <h2 className={heading}>
            <Icon name="globe" size={20} className="text-teal-700" /> {t("Language")}
          </h2>
          <div className="flex gap-1 rounded-xl bg-slate-200 p-1" role="radiogroup" aria-label={t("Language")}>
            {langs.map((l) => (
              <button
                key={l.code}
                type="button"
                role="radio"
                aria-checked={lang === l.code}
                lang={l.code}
                onClick={() => setLang(l.code)}
                className={`min-h-11 flex-1 rounded-lg text-sm font-semibold ${
                  lang === l.code ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500">{t("Medicine names stay in English, as printed on the pack.")}</p>
        </div>

        {/* Offline medicine list */}
        <div className={card}>
          <h2 className={heading}>
            <Icon name="download" size={20} className="text-teal-700" /> {t("Offline medicine list")}
          </h2>
          <p className="text-sm text-slate-600">
            {t("Search medicine prices without internet. Uses about 1.2 MB on this phone. Scanning still needs internet.")}
          </p>
          {pack.state === "ready" && pack.meta && (
            <p className="rounded-lg bg-teal-50 p-2.5 text-sm text-teal-900">
              {t("Saved on this phone: {count} medicines, prices from {date}.", {
                count: pack.meta.count.toLocaleString("en-US"),
                date: date(pack.meta.dataset_date),
              })}
            </p>
          )}
          {pack.update && <p className="text-sm font-medium text-amber-900">{t("A newer list is available.")}</p>}
          {pack.error && (
            <p role="alert" className="rounded-lg bg-red-50 p-2.5 text-sm text-red-800">
              {t("Could not save the list.")} {pack.error}
            </p>
          )}
          <div className="flex gap-2">
            {pack.state === "ready" ? (
              <>
                {pack.update && (
                  <button type="button" onClick={pack.save} disabled={!online} className={`${primaryBtn} flex-1`}>
                    {t("Update")}
                  </button>
                )}
                <button type="button" onClick={removePack} className={`${outlineBtn} flex-1`}>
                  {t("Delete from this phone")}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={pack.save}
                disabled={!online || pack.state !== "none"}
                className={`${primaryBtn} flex-1`}
              >
                {pack.state === "saving" ? t("Saving...") : t("Save on this phone")}
              </button>
            )}
          </div>
          {!online && pack.state === "none" && <p className="text-xs text-slate-500">{t("Connect to the internet to save the list.")}</p>}
        </div>

        {/* Scan history */}
        <div className={card}>
          <h2 className={heading}>
            <Icon name="history" size={20} className="text-teal-700" /> {t("Scan history")}
          </h2>
          <Switch on={historyOn} onChange={toggleHistory} label={t("Keep my scans on this phone")} />
          <p className="text-xs text-slate-500">
            {t("Your last {max} scans are kept only on this phone, not on our server. Anyone who uses this phone can see them.", {
              max: HISTORY_MAX,
            })}
          </p>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-slate-700">
              {historyCount === null ? "" : t(historyCount === 1 ? "{n} scan saved" : "{n} scans saved", { n: historyCount })}
            </span>
            <button type="button" onClick={clearAll} disabled={!historyCount}
              className={`${outlineBtn} border-red-700 text-red-700 disabled:border-slate-200 disabled:text-slate-400`}>
              {t("Clear history")}
            </button>
          </div>
        </div>

        {/* About */}
        <Link href="/about" className="flex min-h-14 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 text-base font-semibold">
          <Icon name="info" size={20} className="text-teal-700" />
          <span className="flex-1">{t("About this app")}</span>
          <Icon name="chev" className="text-slate-400" />
        </Link>

        <p className="text-center text-xs text-slate-500">
          {ABOUT.appName} · {t("Version {v}", { v: ABOUT.version })}
        </p>
      </section>
      <BottomNav />
    </Page>
  );
}
