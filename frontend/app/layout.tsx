import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Noto_Sans_Bengali, Plus_Jakarta_Sans } from "next/font/google";
import AppServices from "@/components/AppServices";
import { LanguageProvider } from "@/lib/i18n";
import { LANG_COOKIE, type Lang } from "@/lib/lang";
import "./globals.css";

// Bangla letters come from this font
const bengali = Noto_Sans_Bengali({ subsets: ["bengali"], variable: "--font-bengali", display: "swap" });
// The app's main font (English text and numbers)
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  title: "Prescription Cost Optimizer",
  description: "Find cheaper medicine brands with the same generic, strength and form.",
  applicationName: "Rx Optimizer",
  appleWebApp: { capable: true, title: "Rx Optimizer", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f766e",
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The language is kept in a cookie so the page arrives already in the right language
  const lang: Lang = (await cookies()).get(LANG_COOKIE)?.value === "bn" ? "bn" : "en";
  return (
    <html lang={lang} className={`${bengali.variable} ${sans.variable}`}>
      <body className="bg-teal-50 text-slate-900 antialiased">
        <LanguageProvider initial={lang}>
          {children}
          <AppServices />
        </LanguageProvider>
      </body>
    </html>
  );
}
