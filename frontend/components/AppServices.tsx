"use client";

import { useEffect } from "react";
import { downloadPack, offlineConsent, packUpdateAvailable } from "@/lib/offline";

/**
 * Runs once when the app opens:
 * 1. Registers the service worker so the app can open without internet
 *    (only in production builds; in `npm run dev` it would cache old code).
 * 2. If the user saved the offline medicine list, quietly updates it when a newer one exists.
 */
export default function AppServices() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}`).catch(() => {});
    }
    if (offlineConsent() === "yes" && navigator.onLine) {
      packUpdateAvailable()
        .then((newer) => (newer ? downloadPack() : null))
        .catch(() => {});
    }
  }, []);
  return null;
}
