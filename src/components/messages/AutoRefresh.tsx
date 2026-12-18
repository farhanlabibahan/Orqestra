"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Refreshes the page data every few seconds while the tab is visible. */
export function AutoRefresh({ every = 8000 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, every);
    return () => window.clearInterval(timer);
  }, [router, every]);
  return null;
}
