"use client";

import Link from "next/link";
import { useRef } from "react";
import { Icon, stagger } from "./ui";
import { useT } from "@/lib/i18n";
import { useOnline } from "@/lib/useOnline";

/** A camera frame with a moving scan line (design G) */
function Viewfinder() {
  const corner = "absolute h-10 w-10 border-teal-300";
  return (
    <div aria-hidden="true" className="relative h-64 overflow-hidden rounded-[26px] bg-teal-900 [@media(max-height:700px)]:h-48">
      <div className="absolute left-1/2 top-1/2 flex h-[72%] w-[46%] -translate-x-1/2 -translate-y-1/2 -rotate-3 flex-col gap-3 rounded-lg bg-teal-50 p-4">
        <span className="text-lg font-extrabold text-teal-700">Rx</span>
        {[70, 90, 55, 80, 45].map((w, i) => (
          <span key={i} className={`h-1.5 rounded-full ${i % 2 ? "bg-slate-300" : "bg-slate-400"}`} style={{ width: `${w}%` }} />
        ))}
      </div>
      <span className={`${corner} left-5 top-5 rounded-tl-xl border-l-4 border-t-4`} />
      <span className={`${corner} right-5 top-5 rounded-tr-xl border-r-4 border-t-4`} />
      <span className={`${corner} bottom-5 left-5 rounded-bl-xl border-b-4 border-l-4`} />
      <span className={`${corner} bottom-5 right-5 rounded-br-xl border-b-4 border-r-4`} />
      <span className="sweep absolute inset-x-6 h-[3px] rounded-full bg-teal-300 shadow-[0_0_16px_4px_rgba(94,234,212,0.6)]" />
    </div>
  );
}

export default function ScanStart({ onPhoto, error }: { onPhoto: (file: File) => void; error: string | null }) {
  const { t } = useT();
  const online = useOnline();
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onPhoto(file);
    e.target.value = "";
  };

  if (!online) {
    return (
      <div className="rise flex flex-col items-center gap-3 rounded-[22px] border border-amber-200 bg-amber-50 p-6 text-center">
        <Icon name="offline" size={36} className="text-amber-700" />
        <p className="font-bold">{t("Scanning needs internet")}</p>
        <p className="text-sm text-slate-600">{t("The photo is read on our server. You can still search medicine prices.")}</p>
        <Link href="/search" className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-teal-700 font-bold text-white">
          <Icon name="search" size={20} /> {t("Search medicine price")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3.5">
      <div className="rise" style={stagger(0)}><Viewfinder /></div>
      <p className="rise text-center text-sm text-slate-600" style={stagger(1)}>
        {t("Take a clear photo of the whole prescription, in good light.")}
      </p>

      {error && <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">{error}</div>}

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={pick} />
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={pick} />

      <button type="button" onClick={() => cameraRef.current?.click()} style={stagger(2)}
        className="rise flex min-h-14 items-center justify-center gap-2.5 rounded-full bg-teal-700 text-base font-bold text-white shadow-lg shadow-teal-700/20 hover:bg-teal-800">
        <Icon name="scan" size={22} /> {t("Take photo")}
      </button>
      <button type="button" onClick={() => galleryRef.current?.click()} style={stagger(3)}
        className="rise flex min-h-12 items-center justify-center gap-2 rounded-full border border-teal-100 bg-teal-50 font-bold text-teal-700 hover:bg-teal-100">
        <Icon name="image" size={20} /> {t("Upload from gallery")}
      </button>

      <p className="rise flex items-center justify-center gap-1.5 text-center text-xs text-slate-500" style={stagger(4)}>
        <Icon name="check" size={14} className="shrink-0 text-teal-700" />
        {t("Your photo is only used to read the medicines. It is not saved on our server.")}
      </p>
    </div>
  );
}
