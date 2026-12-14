// The bold colour panel with an organic edge, used on the welcome and sign-in screens
// (design.md 6, "brand panel"). Presentational only. Owner: Person A.
import type { ReactNode } from "react";

export function BrandPanel({
  brand,
  children,
  className = "",
}: {
  brand?: { name: string; logoUrl?: string };
  children?: ReactNode;
  className?: string;
}) {
  return (
    <aside data-brand-art className={`panel-in relative isolate flex ${children ? "min-h-[200px]" : "min-h-28"} flex-col overflow-hidden text-on-action md:min-h-dvh ${className}`}>
      {/* The shape: a flat colour with a soft, hand-drawn right edge. */}
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 -z-10 h-full w-full">
        <path d="M0 0H84C98 8 91 30 95.5 48C100 68 87 90 73 100H0Z" fill="var(--color-brand)" />
        <path d="M0 62C20 54 34 70 52 66C68 62 74 80 70 100H0Z" fill="#fff" fillOpacity="0.07" />
      </svg>

      {/* Two quiet shapes, echoing the reference: a white bean and a tan cushion. */}
      <div aria-hidden className="float-slow absolute left-[56%] top-[44%] -z-0 h-9 w-20 -rotate-[24deg] rounded-[50%] bg-white/95 shadow-[0_10px_24px_rgba(14,42,51,0.18)] max-md:hidden" />
      <div aria-hidden className="float-slower absolute right-[16%] top-[8%] -z-0 size-16 rotate-[14deg] rounded-[22px] bg-accent-soft shadow-[0_14px_30px_rgba(14,42,51,0.22)] max-md:hidden" />

      <div className="flex flex-1 flex-col justify-between p-8 md:p-14 md:pt-16">
        {brand ? (
          <div className="flex items-center gap-3">
            {brand.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brand.logoUrl} alt="" className="size-8 rounded-full object-cover" />
            ) : (
              <span aria-hidden className="inline-flex size-8 items-center justify-center rounded-full bg-white/20 text-[14px] font-semibold">
                {brand.name.charAt(0).toUpperCase()}
              </span>
            )}
            <span className="text-[15px] font-semibold">{brand.name}</span>
          </div>
        ) : (
          <span aria-hidden className="inline-flex size-8 items-center justify-center rounded-full bg-white/20 text-[14px] font-semibold">
            O
          </span>
        )}
        {children ? <div className="pb-6 md:pb-24 md:pr-[18%]">{children}</div> : null}
      </div>
    </aside>
  );
}

/** Size for the big headline so short names are huge and long ones still fit. */
export function headlineSize(text: string): string {
  const n = text.length;
  if (n <= 8) return "text-[88px] leading-[0.95]";
  if (n <= 14) return "text-[68px] leading-[1]";
  if (n <= 22) return "text-[52px] leading-[1.05]";
  return "text-[40px] leading-[1.1]";
}
