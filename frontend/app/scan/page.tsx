"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BottomNav, Header, Page } from "@/components/ui";
import ScanStart from "@/components/ScanStart";
import Scanning from "@/components/Scanning";
import ConfirmScreen from "@/components/ConfirmScreen";
import MedicineForm from "@/components/MedicineForm";
import PrescriptionViewer from "@/components/PrescriptionViewer";
import ResultsScreen from "@/components/ResultsScreen";
import OfflineOffer from "@/components/OfflineOffer";
import {
  getAlternatives,
  savePrescription,
  scanPrescription,
  type AlternativesResponse,
  type ScannedMedicine,
} from "@/lib/api";
import { saveToHistory } from "@/lib/history";
import { useT } from "@/lib/i18n";
import { stashPendingSave, useUser } from "@/lib/supabase";
import { useLivePrices } from "@/lib/useLivePrices";

type Step = "start" | "scanning" | "confirm" | "edit" | "view" | "loading" | "results";

const TITLES: Record<Step, string> = {
  start: "Scan prescription",
  scanning: "Scan prescription",
  confirm: "Check your medicines",
  edit: "Edit medicine",
  view: "Your prescription",
  loading: "Finding cheaper brands",
  results: "Your savings",
};

export default function ScanPage() {
  const router = useRouter();
  const { t } = useT();
  const { user } = useUser();
  const [step, setStep] = useState<Step>("start");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [medicines, setMedicines] = useState<ScannedMedicine[]>([]);
  const [editing, setEditing] = useState<number | null>(null); // null = adding a new one
  const [results, setResults] = useState<AlternativesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const historyId = useRef<string | null>(null); // this scan's entry in the phone's history

  // Keep the history entry up to date (e.g. after live prices arrive)
  function remember(meds: ScannedMedicine[], data: AlternativesResponse) {
    saveToHistory(meds, data, historyId.current ?? undefined)
      .then((id) => {
        if (id) historyId.current = id;
      })
      .catch(() => {}); // history is a convenience; never block the results
  }

  // Today's MedEx prices for the picks, checked in the background
  const { progress: live, start: startLive, stop: stopLive } = useLivePrices(async () => {
    const fresh = await getAlternatives(medicines);
    setResults(fresh);
    remember(medicines, fresh);
    return fresh;
  });

  // Free the photo from memory when leaving the page
  useEffect(() => () => { if (imageUrl) URL.revokeObjectURL(imageUrl); }, [imageUrl]);

  function back() {
    if (step === "results") stopLive();
    if (step === "start") router.push("/");
    else if (step === "confirm") setStep("start");
    else if (step === "edit" || step === "view" || step === "results") setStep("confirm");
  }

  async function handlePhoto(file: File) {
    setError(null);
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImageUrl(URL.createObjectURL(file)); // stays on the phone, used for "View prescription"
    setStep("scanning");
    try {
      const res = await scanPrescription(file);
      if (!res.ok) {
        setError(res.message);
        setStep("start");
        return;
      }
      setMedicines(res.medicines);
      historyId.current = null; // a new scan gets a new history entry
      setStep("confirm");
    } catch (e) {
      setError(e instanceof TypeError ? t("Could not reach the server. Check your internet and try again.") : (e as Error).message);
      setStep("start");
    }
  }

  function saveMedicine(m: ScannedMedicine) {
    setMedicines(editing === null ? [...medicines, m] : medicines.map((x, i) => (i === editing ? m : x)));
    setStep("confirm");
  }

  async function handleConfirm() {
    setError(null);
    setStep("loading");
    try {
      const first = await getAlternatives(medicines);
      setResults(first);
      setStep("results");
      remember(medicines, first);
      startLive(first); // runs after the results are on screen, so the user never waits for it
    } catch (e) {
      setError(t("Could not load alternatives. {reason}", { reason: (e as Error).message }));
      setStep("confirm");
    }
  }

  function restart() {
    stopLive();
    historyId.current = null;
    setMedicines([]);
    setResults(null);
    setError(null);
    setStep("start");
  }

  const canGoBack = step !== "scanning" && step !== "loading";
  // Steps 1-3 shown as a bar under the title; the bottom bar shows except while a step has its own button bar
  const stepNo = step === "start" || step === "scanning" ? 1 : step === "results" ? 3 : 2;
  const showNav = step === "start" || step === "scanning" || step === "loading" || step === "results";

  return (
    <Page>
      <Header title={t(TITLES[step])} onBack={canGoBack ? back : undefined}
        right={<span className="shrink-0 text-xs font-bold text-teal-100">{t("Step {n} of 3", { n: stepNo })}</span>}>
        <span className="block h-1.5 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
          <span key={stepNo} className="grow-x block h-full rounded-full bg-teal-300" style={{ width: `${(stepNo / 3) * 100}%` }} />
        </span>
      </Header>
      <section className="flex-1 px-5 pb-5 pt-1">
        {step === "start" && <ScanStart onPhoto={handlePhoto} error={error} />}
        {step === "scanning" && <Scanning imageUrl={imageUrl} />}
        {step === "confirm" && (
          <ConfirmScreen
            medicines={medicines}
            imageUrl={imageUrl}
            setMedicines={setMedicines}
            onEdit={(i) => { setEditing(i); setStep("edit"); }}
            onAdd={() => { setEditing(null); setStep("edit"); }}
            onViewImage={() => setStep("view")}
            onConfirm={handleConfirm}
            error={error}
          />
        )}
        {step === "edit" && (
          <MedicineForm
            key={editing ?? "new"}
            initial={editing === null ? null : medicines[editing]}
            onSave={saveMedicine}
          />
        )}
        {step === "view" && imageUrl && <PrescriptionViewer imageUrl={imageUrl} medicines={medicines} />}
        {step === "loading" && (
          <div className="flex flex-col items-center gap-4 py-20 text-slate-600">
            <div className="h-11 w-11 animate-spin rounded-full border-4 border-teal-100 border-t-teal-700" />
            <p className="font-semibold">{t("Comparing brands...")}</p>
          </div>
        )}
        {step === "results" && results && (
          <ResultsScreen
            data={results}
            live={live}
            loggedIn={Boolean(user)}
            onSave={async (label) => { await savePrescription(medicines, results, label); }}
            onLoginToSave={(label) => {
              stashPendingSave({ medicines, results, label });
              router.push(`/login?next=${encodeURIComponent("/saved?tab=account")}`);
            }}
            onRestart={restart}
            extra={<OfflineOffer />}
          />
        )}
      </section>
      {showNav && <BottomNav />}
    </Page>
  );
}
