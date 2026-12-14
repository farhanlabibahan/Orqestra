// Small building blocks for the documentation pages. Tokens only. Owner: Person C.
import type { ReactNode } from "react";

export function DocSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 first:mt-0">
      <h2 className="text-[18px] font-semibold text-ink">{title}</h2>
      <div className="mt-3 space-y-3 text-[15px] leading-6 text-ink">{children}</div>
    </section>
  );
}

export function DocTable({ head, rows, caption }: { head: string[]; rows: ReactNode[][]; caption?: string }) {
  return (
    <div tabIndex={0} role="region" aria-label={caption ?? head.join(", ")} className="overflow-x-auto rounded-card border border-line">
      <table className="w-full border-collapse text-left text-[15px]">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="border-b border-line px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line last:border-b-0 align-top">
              {r.map((c, j) => (
                <td key={j} className="px-4 py-3 tabular-nums text-ink">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
