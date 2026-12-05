"use client";

import { useEffect, useState } from "react";
import { Icon } from "./ui";
import { useT } from "@/lib/i18n";
import { offlineConsent, setOfflineConsent } from "@/lib/offline";
import { useOfflinePack } from "@/lib/useOfflinePack";
import { useOnline } from "@/lib/useOnline";

/**
 * Shown after a result, once: asks whether to save the medicine list on this
 * phone for offline search. "Not now" is remembered; Settings can change it later.
 */
export default function OfflineOffer() {
  const { t } = useT();
  const online = useOnline();
  const pack = useOfflinePack();
  const [asked, setAsked] = useState<boolean | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => setAsked(offlineConsent() !== null), []);

  if (done) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-2xl bg-teal-50 p-3.5 text-sm text-teal-900">
        <Icon name="check" size={18} /> {t("Saved. You can now search medicines without internet.")}
      </p>
    );
  }
  if (asked !== false || !online || pack.state === "loading" || pack.state === "ready") return null;

  async function save() {
    if (await pack.save()) setDone(true);
  }

  return (
    <div className="rise flex flex-col gap-2.5 rounded-[22px] bg-amber-50 p-4 ring-1 ring-amber-200">
      <p className="flex items-center gap-2 font-extrabold">
        <Icon name="download" size={20} className="text-teal-700" /> {t("Search medicines without internet?")}
      </p>
      <p className="text-sm text-slate-600">
        {t("Save the medicine list on this phone (about 1.2 MB). Searching prices will then work offline. Scanning still needs internet.")}
      </p>
      {pack.error && (
        <p role="alert" className="text-sm text-red-700">
          {t("Could not save the list.")} {pack.error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            setOfflineConsent("no");
            setAsked(true);
          }}
          className="min-h-11 flex-1 rounded-full border border-slate-300 text-sm font-semibold text-slate-700"
        >
          {t("Not now")}
        </button>
        <button
          type="button"
          onClick={save}
          disabled={pack.state === "saving"}
          className="min-h-11 flex-1 rounded-full bg-teal-700 text-sm font-bold text-white disabled:bg-slate-300"
        >
          {pack.state === "saving" ? t("Saving...") : t("Save on this phone")}
        </button>
      </div>
    </div>
  );
}
