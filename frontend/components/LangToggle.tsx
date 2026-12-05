"use client";

import { useT } from "@/lib/i18n";

/** Shows the OTHER language; one tap switches. */
export default function LangToggle() {
  const { lang, setLang } = useT();
  const next = lang === "en" ? "bn" : "en";
  return (
    <button
      type="button"
      onClick={() => setLang(next)}
      aria-label={next === "bn" ? "বাংলায় দেখুন (Switch to Bangla)" : "Switch to English (ইংরেজিতে দেখুন)"}
      lang={next}
      className="flex min-h-9 items-center rounded-full bg-white/15 px-3.5 text-sm font-bold text-white hover:bg-white/25"
    >
      {next === "bn" ? "বাংলা" : "EN"}
    </button>
  );
}
