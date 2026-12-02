"use client";

// English / Bangla. English text is the key; lib/strings-bn.ts holds the Bangla.
// Medicine names, generic names and dosage forms stay in English (as on the pack),
// and digits stay English in both languages.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { BN } from "./strings-bn";
import { LANG_COOKIE, type Lang } from "./lang";

export type { Lang };

type Vars = Record<string, string | number>;

type I18n = {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** t("Save {amount}", { amount: "৳ 20" }) */
  t: (text: string, vars?: Vars) => string;
  /** 25 Nov 2026 style, always with English digits */
  date: (d: string | Date) => string;
  /** 9:30 pm style, always with English digits */
  time: (d: string | Date) => string;
};

const Ctx = createContext<I18n | null>(null);

function fill(text: string, vars?: Vars) {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

const warned = new Set<string>();

function readSaved(): Lang | null {
  try {
    const v = localStorage.getItem(LANG_COOKIE);
    return v === "bn" || v === "en" ? v : null;
  } catch {
    return null;
  }
}

export function LanguageProvider({ initial, children }: { initial: Lang; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial);

  // A page opened offline comes from the cache and may be in the other language
  useEffect(() => {
    const saved = readSaved();
    if (saved && saved !== initial) setLangState(saved);
  }, [initial]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(LANG_COOKIE, l);
    } catch {}
    // The cookie lets the server send the page in the right language, so there is no flash of English
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  const value = useMemo<I18n>(() => {
    const t = (text: string, vars?: Vars) => {
      if (lang === "en") return fill(text, vars);
      const bn = BN[text];
      if (bn === undefined && process.env.NODE_ENV !== "production" && !warned.has(text)) {
        warned.add(text);
        console.warn(`[i18n] No Bangla for: "${text}"`);
      }
      return fill(bn ?? text, vars);
    };
    const locale = lang === "bn" ? "bn-BD-u-nu-latn" : "en-GB";
    const date = (d: string | Date) =>
      new Date(d).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
    const time = (d: string | Date) => new Date(d).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", hour12: true });
    return { lang, setLang, t, date, time };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useT(): I18n {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useT must be used inside LanguageProvider");
  return ctx;
}
