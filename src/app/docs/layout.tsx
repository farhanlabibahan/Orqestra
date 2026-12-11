// Public documentation pages: model card and compliance (FR-M11-06, -07). Owner: Person C.
// No sign-in needed and no personal data shown.
import Link from "next/link";

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-full bg-bg px-4 py-8 md:px-8">
      <div className="mx-auto max-w-[960px]">
        <nav aria-label="Documentation" className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px]">
          <span className="font-semibold text-ink">Orqestra</span>
          <Link className="font-medium text-brand-strong underline underline-offset-4" href="/docs/model-card">Model card</Link>
          <Link className="font-medium text-brand-strong underline underline-offset-4" href="/docs/compliance">Compliance</Link>
        </nav>
        <main className="rounded-frame bg-surface p-6 md:p-10">{children}</main>
      </div>
    </div>
  );
}
