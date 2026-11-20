"use client";

import { useEffect } from "react";

/** Registers the service worker in production builds only (dev caching gets in the way). */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Registration failure only disables offline support; the app still works.
    });
  }, []);
  return null;
}
