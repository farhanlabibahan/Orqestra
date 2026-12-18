"use client";
// Keeps the thread fresh: refreshes while the tab is visible, and scrolls to the newest message.
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

export function LiveThread({ children, count }: { children: ReactNode; count: number }) {
  const router = useRouter();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tick = () => { if (document.visibilityState === "visible") router.refresh(); };
    const timer = window.setInterval(tick, 5000);
    return () => window.clearInterval(timer);
  }, [router]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [count]);
  return <div className="flex-1 overflow-y-auto px-4 py-4">{children}<div ref={end} /></div>;
}
