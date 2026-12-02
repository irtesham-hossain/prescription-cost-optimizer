"use client";

import { BottomNav, Header, Icon, Page } from "@/components/ui";
import { ABOUT } from "@/lib/about";
import { useT } from "@/lib/i18n";

const card = "flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-4";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

export default function AboutPage() {
  const { t } = useT();
  const credits = [
    { what: t("Medicine and price data"), who: t("MedEx Bangladesh medicine list (Kaggle dataset); today's prices from medex.com.bd") },
    { what: t("Reading prescriptions"), who: "Google Gemini" },
    { what: t("Built with"), who: "Next.js, Tailwind CSS, FastAPI, PostgreSQL (Supabase)" },
  ];

  return (
    <Page>
      <Header title={t("About this app")} backHref="/settings" />
      <section className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-teal-900 p-5 text-center text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" width={64} height={64} className="h-16 w-16 rounded-2xl" />
          <h2 className="text-lg font-bold">{ABOUT.appName}</h2>
          <p className="text-sm text-teal-100">
            {t("Scan a prescription and find cheaper brands with the same generic, strength and form.")}
          </p>
          <p className="text-xs text-teal-200">{t("Version {v}", { v: ABOUT.version })}</p>
        </div>

        <div className={card}>
          <h2 className="text-base font-semibold">{t("Developed by")}</h2>
          <ul className="flex flex-col gap-3">
            {ABOUT.team.map((m) => (
              <li key={m.name} className="flex items-center gap-3">
                {m.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.photo} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-100 font-bold text-teal-800">
                    {initials(m.name)}
                  </span>
                )}
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold">{m.name}</span>
                  <span className="text-sm text-slate-600">{t(m.role)}</span>
                  {m.email && (
                    <a href={`mailto:${m.email}`} className="flex items-center gap-1 break-all text-xs font-medium text-teal-700">
                      <Icon name="mail" size={13} /> {m.email}
                    </a>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className={card}>
          <h2 className="text-base font-semibold">{t("Project")}</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
            <dt className="text-slate-500">{t("Course")}</dt>
            <dd>{ABOUT.course}</dd>
            <dt className="text-slate-500">{t("University")}</dt>
            <dd>{ABOUT.university}</dd>
            {ABOUT.semester && (
              <>
                <dt className="text-slate-500">{t("Semester")}</dt>
                <dd>{ABOUT.semester}</dd>
              </>
            )}
            {ABOUT.supervisor && (
              <>
                <dt className="text-slate-500">{t("Supervisor")}</dt>
                <dd>{ABOUT.supervisor}</dd>
              </>
            )}
          </dl>
          <a href={ABOUT.github} target="_blank" rel="noreferrer"
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-teal-700 text-sm font-semibold text-teal-700">
            <Icon name="code" size={18} /> {t("Source code on GitHub")}
          </a>
        </div>

        <div className={card}>
          <h2 className="text-base font-semibold">{t("Data and tools")}</h2>
          <dl className="flex flex-col gap-2 text-sm">
            {credits.map((c) => (
              <div key={c.what}>
                <dt className="text-slate-500">{c.what}</dt>
                <dd>{c.who}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="rounded-2xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">
          <b>{t("Important:")}</b>{" "}
          {t("This app compares prices only. It is not medical advice. Ask your doctor or pharmacist before changing any medicine.")}
        </div>
      </section>
      <BottomNav />
    </Page>
  );
}
