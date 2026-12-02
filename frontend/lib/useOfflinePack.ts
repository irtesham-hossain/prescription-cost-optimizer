"use client";

import { useCallback, useEffect, useState } from "react";
import {
  deletePack,
  downloadPack,
  getPackMeta,
  packUpdateAvailable,
  setOfflineConsent,
  type PackMeta,
} from "./offline";

export type PackState = "loading" | "none" | "saving" | "ready";

/** Status of the offline medicine list on this phone, with save / delete. */
export function useOfflinePack() {
  const [meta, setMeta] = useState<PackMeta | null>(null);
  const [state, setState] = useState<PackState>("loading");
  const [update, setUpdate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const m = await getPackMeta();
    setMeta(m);
    setState(m ? "ready" : "none");
    if (m && navigator.onLine) setUpdate(await packUpdateAvailable());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const save = useCallback(async () => {
    setError(null);
    setState("saving");
    try {
      const m = await downloadPack();
      setOfflineConsent("yes");
      setMeta(m);
      setUpdate(null);
      setState("ready");
      return true;
    } catch (e) {
      setError((e as Error).message);
      setState(meta ? "ready" : "none");
      return false;
    }
  }, [meta]);

  const remove = useCallback(async () => {
    await deletePack();
    setOfflineConsent("no");
    setMeta(null);
    setUpdate(null);
    setState("none");
  }, []);

  return { meta, state, update, error, save, remove };
}
