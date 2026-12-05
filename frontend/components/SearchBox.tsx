"use client";

import { useEffect, useState } from "react";
import { searchMedicine, type SearchResult } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { Icon } from "./ui";

// Type a name, see matching medicines, tap one to choose it.
export default function SearchBox({
  onPick,
  placeholder,
  autoFocus = false,
}: {
  onPick: (r: SearchResult) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const { t } = useT();
  const [q, setQ] = useState("");
  const [failed, setFailed] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    // wait until the user stops typing for 300 ms
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        setResults(await searchMedicine(q.trim()));
        setFailed(false);
      } catch {
        setResults([]);
        setFailed(true);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div>
      <label className="flex min-h-13 items-center gap-2.5 rounded-full border border-teal-100 bg-white px-4 text-slate-900 shadow-sm focus-within:border-teal-500">
        <Icon name="search" size={20} className="shrink-0 text-teal-700" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder ?? t("Search a medicine by name...")}
          aria-label={placeholder ?? t("Search a medicine by name...")}
          autoFocus={autoFocus}
          className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none placeholder:text-slate-400"
        />
        {loading && <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-teal-100 border-t-teal-700" aria-label={t("Searching...")} />}
      </label>
      {failed && !loading && (
        <p className="mt-2 rounded-2xl bg-red-50 px-3 py-2 text-xs text-red-800">{t("Could not search. Check your internet, or save the medicine list in Settings.")}</p>
      )}
      {results.length > 0 && (
        <ul className="mt-2 max-h-72 overflow-y-auto rounded-[20px] border border-teal-100 bg-white text-slate-900 shadow-lg">
          {results.map((r, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => {
                  onPick(r);
                  setQ("");
                  setResults([]);
                }}
                className="w-full border-b border-teal-50 px-4 py-2.5 text-left text-sm last:border-0 hover:bg-teal-50"
              >
                <span className="font-semibold">{r.brand_name}</span> {r.strength} {r.dosage_form}
                <span className="block text-xs text-slate-500">{r.manufacturer}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
