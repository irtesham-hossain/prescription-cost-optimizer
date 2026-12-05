"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { packReady } from "@/lib/offline";
import { useOnline } from "@/lib/useOnline";

// Small inline icons (stroke style)
const PATHS: Record<string, React.ReactNode> = {
  back: <path d="M15 18l-6-6 6-6" />,
  home: (<><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /></>),
  scan: (<><path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2" /><path d="M8 9h8M8 12h8M8 15h5" /></>),
  search: (<><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>),
  saved: <path d="M6 3h12v18l-6-4-6 4z" />,
  pin: (<><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>),
  image: (<><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 17l-5-5-9 8" /></>),
  edit: <path d="M4 20h4L19 9l-4-4L4 16z" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  share: (<><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="18" cy="18" r="2.5" /><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6" /></>),
  show: (<><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>),
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z" />,
  route: <path d="M3 11l18-8-8 18-2-8z" />,
  bell: (<><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10 20a2 2 0 0 0 4 0" /></>),
  check: <path d="M5 12l5 5 9-10" />,
  chev: <path d="M9 6l6 6-6 6" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  user: (<><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>),
  globe: (<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" /></>),
  info: (<><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>),
  history: (<><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></>),
  download: (<><path d="M12 4v11M7 10l5 5 5-5" /><path d="M5 20h14" /></>),
  offline: (<><path d="M3 3l18 18" /><path d="M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M19 13a10 10 0 0 0-2.3-1.6M2 9.5a15 15 0 0 1 4.3-2.8M22 9.5A15 15 0 0 0 11 5.1" /><path d="M12 20h.01" /></>),
  code: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />,
  mail: (<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>),
};

export function Icon({ name, size = 22, className = "" }: { name: string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {PATHS[name]}
    </svg>
  );
}

/** Gentle moving wave along the bottom edge of the teal header (design G). */
export function Wave({ fill = "#ffffff", moving = false }: { fill?: string; moving?: boolean }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 -bottom-px block h-6 overflow-hidden">
      <svg viewBox="0 0 780 24" preserveAspectRatio="none" className={`block h-6 w-[200%] ${moving ? "wave-flow" : ""}`}>
        <path d="M0 15C80 0 150 26 230 12C300 1 350 9 390 5C470 0 540 26 620 12C690 1 740 9 780 5V24H0Z" fill={fill} />
      </svg>
    </span>
  );
}

/** "--i" for staggered entrance animations */
export const stagger = (i: number) => ({ "--i": i }) as React.CSSProperties;

/**
 * Teal top bar with a wave edge. Give onBack for an in-page step, or backHref for another page;
 * neither = no arrow. Anything in children sits under the title, inside the teal area.
 */
export function Header({
  title,
  onBack,
  backHref,
  right,
  children,
}: {
  title: string;
  onBack?: () => void;
  backHref?: string;
  right?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const { t } = useT();
  const showBack = onBack || backHref;
  return (
    // A tall header (with children) scrolls away; a plain one stays on top
    <header className={`${children ? "relative" : "sticky top-0"} z-20 bg-teal-700 px-4 pb-7 pt-3 text-white`}>
      <div className="flex min-h-11 items-center gap-2">
        {showBack && (
          <button
            type="button"
            aria-label={t("Go back")}
            onClick={() => (onBack ? onBack() : router.push(backHref!))}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
          >
            <Icon name="back" size={20} />
          </button>
        )}
        <h1 className="flex-1 truncate text-lg font-extrabold tracking-tight">{title}</h1>
        {right}
      </div>
      {children && <div className="mt-3">{children}</div>}
      <Wave />
    </header>
  );
}

const NAV = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/scan", label: "Scan", icon: "scan" },
  { href: "/search", label: "Search", icon: "search" },
  { href: "/saved", label: "Saved", icon: "saved" },
];

export function BottomNav() {
  const path = usePathname();
  const { t } = useT();
  return (
    <nav className="safe-bottom sticky bottom-0 z-30 mt-auto flex justify-around border-t border-teal-100 bg-white/95 px-2 pt-1.5 backdrop-blur">
      {NAV.map((n) => {
        const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-w-16 flex-col items-center gap-0.5 px-2 py-1.5 text-[11px] ${
              active ? "font-bold text-teal-700" : "font-medium text-slate-500"
            }`}
          >
            <span className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${active ? "bg-teal-50" : ""}`}>
              <Icon name={n.icon} />
            </span>
            {t(n.label)}
          </Link>
        );
      })}
    </nav>
  );
}

/** Ad placeholder. Always labelled. Never placed inside the medicine comparison. */
export function AdSlot({ text, compact = false }: { text: string; compact?: boolean }) {
  const { t } = useT();
  return (
    <aside
      aria-label={t("Advertisement")}
      className={`flex items-center gap-3 rounded-2xl border border-dashed border-teal-200 bg-teal-50/50 px-3.5 ${
        compact ? "min-h-14 py-2" : "min-h-[72px] py-3"
      }`}
    >
      <span className="rounded-md bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">{t("Ad")}</span>
      <span className="text-sm text-slate-600">{t(text)}</span>
    </aside>
  );
}

/** Thin bar at the top of every page while the phone has no internet. */
function OfflineBar() {
  const online = useOnline();
  const { t } = useT();
  const [hasList, setHasList] = useState(false);
  useEffect(() => {
    if (!online) packReady().then(setHasList).catch(() => setHasList(false));
  }, [online]);
  if (online) return null;
  return (
    <div role="status" className="flex items-center gap-2 bg-amber-100 px-4 py-2 text-xs font-medium text-amber-950">
      <Icon name="offline" size={16} className="shrink-0" />
      {hasList
        ? t("You are offline. Medicine search still works with saved prices.")
        : t("You are offline. Save the medicine list in Settings to search without internet.")}
    </div>
  );
}

export function Page({ children }: { children: React.ReactNode }) {
  return (
    <main className="app-page mx-auto flex max-w-md flex-col bg-white shadow-sm">
      <OfflineBar />
      {children}
    </main>
  );
}
