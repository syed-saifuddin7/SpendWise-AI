"use client";

import { useEffect } from "react";

/**
 * Registers the offline app-shell service worker. Kept out of development so
 * hot reload keeps working; production and preview deploys get the full shell.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    if (process.env.NODE_ENV !== "production") {
      return;
    }

    let cancelled = false;

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((registration) => {
        if (cancelled) return;
        registration.update().catch(() => {});
      })
      .catch(() => {
        // An offline shell is an enhancement. Never block the app on it.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
