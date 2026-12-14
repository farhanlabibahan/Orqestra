"use client";
// A number that counts up when it appears. Shows the final value on the server and
// without motion preference, so the page is correct before and without JavaScript.
import { useEffect, useState } from "react";

export function CountUp({ value, ms = 900 }: { value: number; ms?: number }) {
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || value === 0) return;
    let raf = 0;
    let last = -1;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      const next = Math.round(value * (1 - Math.pow(1 - p, 3)));
      if (next !== last) {
        last = next;
        setShown(next);
      }
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);

  return <span className="tabular-nums">{shown}</span>;
}
