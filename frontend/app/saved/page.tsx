"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useState } from "react";
import { AdSlot, BottomNav, Header, Icon, Page } from "@/components/ui";
import ResultsScreen from "@/components/ResultsScreen";
import {
  deletePrescription,
  durationDays,
  listPrescriptions,
  savePrescription,
  taka,
  type AlternativesResponse,
  type SavedPrescription,
  type ScannedMedicine,
} from "@/lib/api";
import { deleteFromHistory, historyEnabled, listHistory, type HistoryItem } from "@/lib/history";
import { useT } from "@/lib/i18n";
import { stashPendingSave, supabase, takePendingSave, useUser } from "@/lib/supabase";

const DAY = 24 * 60 * 60 * 1000;
type T = (text: string, vars?: Record<string, string | number>) => string;
type Tab = "history" | "account";

/** The medicine that runs out soonest (within 5 days), for a refill reminder. */
function refillNote(medicines: ScannedMedicine[] | undefined, createdAt: string, t: T): string | null {
  const age = Math.floor((Date.now() - new Date(createdAt).getTime()) / DAY);
  let best: { name: string; left: number } | null = null;
  for (const m of medicines ?? []) {
    const days = durationDays(m.duration);
    if (days === null) continue;
    const left = days - age;
    if (left >= 0 && left <= 5 && (!best || left < best.left)) best = { name: m.matched_brand || m.brand_name, left };
  }
  if (!best) return null;
  if (best.left === 0) return t("{name} runs out today", { name: best.name });
  return t(best.left === 1 ? "{name} runs out in {n} day" : "{name} runs out in {n} days", { name: best.name, n: best.left });
}

type Pending = { medicines: ScannedMedicine[]; results: AlternativesResponse; label: string };

/** One row in either list */
function ListItem({
  title,
  subtitle,
  medicinesText,
  saving,
  note,
  onOpen,
}: {
  title: string;
  subtitle?: string;
  medicinesText: string;
  saving: number;
  note: string | null;
  onOpen: () => void;
}) {
  const { t } = useT();
  return (
    <button type="button" onClick={onOpen} className="flex flex-col gap-1.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-left">
      <span className="flex w-full items-start justify-between gap-2">
        <span className="font-semibold">{title}</span>
        <span className="shrink-0 text-sm font-semibold text-teal-700">{t("Save {amount}", { amount: taka(saving) })}</span>
      </span>
      {subtitle && <span className="text-xs text-slate-500">{subtitle}</span>}
      <span className="text-[13px] text-slate-600">{medicinesText}</span>
      {note && (
        <span className="flex w-fit items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
          <Icon name="bell" size={13} /> {note}
        </span>
      )}
    </button>
  );
}

export default function SavedPage() {
  const router = useRouter();
  const { t, date, time } = useT();
  const { user, loading } = useUser();
  const [tab, setTab] = useState<Tab>("history");

  // Account list
  const [items, setItems] = useState<SavedPrescription[] | null>(null);
  const [open, setOpen] = useState<SavedPrescription | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // History on this phone
  const [history, setHistory] = useState<HistoryItem[] | null>(null);
  const [historyOn, setHistoryOn] = useState(true);
  const [openHistory, setOpenHistory] = useState<HistoryItem | null>(null);

  useEffect(() => {
    // After logging in to save, come back to the account tab
    if (new URLSearchParams(window.location.search).get("tab") === "account") setTab("account");
    setHistoryOn(historyEnabled());
    listHistory().then(setHistory).catch(() => setHistory([]));
  }, []);

  const load = useCallback(async () => {
    try {
      // Finish a save that was started before logging in
      const pending = takePendingSave<Pending>();
      if (pending) {
        await savePrescription(pending.medicines, pending.results, pending.label);
        setNotice(pending.label ? t("Saved “{label}”.", { label: pending.label }) : t("Prescription saved."));
        setTab("account");
      }
      setItems(await listPrescriptions());
      setError(null);
    } catch (e) {
      setError(e instanceof TypeError ? t("No internet. Your saved prescriptions need internet.") : (e as Error).message);
    }
  }, [t]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  async function remove(p: SavedPrescription) {
    if (!confirm(t("Delete “{name}”?", { name: p.label || date(p.created_at) }))) return;
    try {
      await deletePrescription(p.id);
      setItems((items ?? []).filter((x) => x.id !== p.id));
      setOpen(null);
    } catch (e) {
      alert((e as Error).message);
    }
  }

  async function removeHistory(h: HistoryItem) {
    if (!confirm(t("Delete this scan from the history on this phone?"))) return;
    await deleteFromHistory(h.id);
    setHistory((history ?? []).filter((x) => x.id !== h.id));
    setOpenHistory(null);
  }

  // ----- One saved prescription (account) -----
  if (open) {
    return (
      <Page>
        <Header title={open.label || date(open.created_at)} onBack={() => setOpen(null)} />
        <section className="flex flex-1 flex-col gap-3 p-5">
          <ResultsScreen data={open.results} saved />
          <button type="button" onClick={() => remove(open)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-red-700 font-semibold text-red-700">
            <Icon name="trash" size={18} /> {t("Delete this prescription")}
          </button>
        </section>
      </Page>
    );
  }

  // ----- One scan from the history -----
  if (openHistory) {
    const h = openHistory;
    return (
      <Page>
        <Header title={`${date(h.created_at)}, ${time(h.created_at)}`} onBack={() => setOpenHistory(null)} />
        <section className="flex flex-1 flex-col gap-3 p-5">
          <p className="flex items-center gap-2 text-xs text-slate-500">
            <Icon name="history" size={14} /> {t("From the history on this phone. Prices as they were on {date}.", { date: date(h.updated_at) })}
          </p>
          <ResultsScreen
            data={h.results}
            askToSave={false}
            loggedIn={Boolean(user)}
            onSave={async (label) => { await savePrescription(h.medicines, h.results, label); }}
            onLoginToSave={(label) => {
              stashPendingSave({ medicines: h.medicines, results: h.results, label });
              router.push(`/login?next=${encodeURIComponent("/saved?tab=account")}`);
            }}
          />
          <button type="button" onClick={() => removeHistory(h)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-red-700 font-semibold text-red-700">
            <Icon name="trash" size={18} /> {t("Delete from history")}
          </button>
        </section>
      </Page>
    );
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "history", label: t("History") },
    { key: "account", label: t("Saved") },
  ];

  return (
    <Page>
      <Header title={t("Saved prescriptions")} backHref="/" />
      <section className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex gap-1 rounded-xl bg-slate-200 p-1" role="tablist" aria-label={t("Saved prescriptions")}>
          {tabs.map((x) => (
            <button key={x.key} type="button" role="tab" aria-selected={tab === x.key} onClick={() => setTab(x.key)}
              className={`min-h-11 flex-1 rounded-lg text-sm font-semibold ${tab === x.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}>
              {x.label}
            </button>
          ))}
        </div>

        {tab === "history" && (
          <>
            <p className="text-xs text-slate-500">{t("Your recent scans, kept only on this phone.")}</p>
            {history === null && <p className="text-sm text-slate-600">{t("Loading...")}</p>}
            {history?.length === 0 && (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white p-6 text-center">
                <Icon name="history" size={32} className="text-slate-400" />
                {historyOn ? (
                  <>
                    <p className="font-semibold">{t("No scans yet")}</p>
                    <p className="text-sm text-slate-600">{t("Every prescription you scan will appear here.")}</p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold">{t("History is turned off")}</p>
                    <Link href="/settings" className="min-h-11 py-2 text-sm font-semibold text-teal-700">
                      {t("Turn it on in Settings")}
                    </Link>
                  </>
                )}
              </div>
            )}
            {history?.map((h) => (
              <ListItem
                key={h.id}
                title={`${date(h.created_at)}, ${time(h.created_at)}`}
                medicinesText={h.title}
                saving={h.total_saving}
                note={refillNote(h.medicines, h.created_at, t)}
                onOpen={() => setOpenHistory(h)}
              />
            ))}
            {!historyOn && (history?.length ?? 0) > 0 && (
              <p className="text-xs text-slate-500">{t("History is turned off, so new scans are not added.")}</p>
            )}
          </>
        )}

        {tab === "account" && !loading && !user && (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-6 text-center">
            <Icon name="saved" size={32} className="text-teal-700" />
            <p className="font-semibold">{t("Log in to see your saved prescriptions")}</p>
            <p className="text-sm text-slate-600">{t("Your saved prescriptions stay with your account, on any phone.")}</p>
            <Link href={`/login?next=${encodeURIComponent("/saved?tab=account")}`}
              className="flex min-h-12 w-full items-center justify-center rounded-xl bg-teal-700 font-semibold text-white">
              {t("Log in")}
            </Link>
            <Link href={`/login?next=${encodeURIComponent("/saved?tab=account")}&mode=signup`} className="min-h-11 py-2 text-sm font-semibold text-teal-700">
              {t("Create an account")}
            </Link>
          </div>
        )}
        {tab === "account" && loading && <p className="text-sm text-slate-600">{t("Loading...")}</p>}

        {tab === "account" && user && (
          <>
            {notice && <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{notice}</p>}
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            {items === null && !error && <p className="text-sm text-slate-600">{t("Loading...")}</p>}
            {items?.length === 0 && (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white p-6 text-center">
                <Icon name="saved" size={32} className="text-slate-400" />
                <p className="font-semibold">{t("No saved prescriptions yet")}</p>
                <p className="text-sm text-slate-600">{t("After a scan, tap Save on the results page.")}</p>
              </div>
            )}
            {items?.map((p, i) => (
              <Fragment key={p.id}>
                <ListItem
                  title={p.label || date(p.created_at)}
                  subtitle={p.label ? date(p.created_at) : undefined}
                  medicinesText={p.title}
                  saving={p.total_saving}
                  note={refillNote(p.medicines, p.created_at, t)}
                  onOpen={() => setOpen(p)}
                />
                {i === 0 && items.length > 1 && <AdSlot compact text="Small banner for a health partner" />}
              </Fragment>
            ))}
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-200 pt-3 text-sm">
              <span className="truncate text-slate-600">{user.email}</span>
              <button type="button" onClick={() => supabase.auth.signOut()}
                className="min-h-11 shrink-0 px-2 font-semibold text-red-700">
                {t("Log out")}
              </button>
            </div>
          </>
        )}
      </section>
      <BottomNav />
    </Page>
  );
}
