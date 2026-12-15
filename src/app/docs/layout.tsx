import Link from "next/link";

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-full bg-[#f7f8f6]">
      <nav aria-label="Documentation" className="border-b border-[#dfe6e3] bg-[#f7f8f6] px-5 py-4 md:px-10">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-6">
          <Link href="/docs" className="flex items-center gap-3 text-[14px] font-semibold tracking-[-0.02em] text-[#123d45]">
            <span className="grid h-8 w-8 place-items-center bg-[#123d45] text-[11px] font-bold text-white">O</span>
            Orqestra <span className="hidden font-normal text-[#7c8e8f] sm:inline">/ Docs</span>
          </Link>
          <div className="flex items-center gap-5 text-[13px] text-[#52707a]">
            <Link className="hidden hover:text-[#123d45] sm:inline" href="/docs/model-card">Model card</Link>
            <Link className="hidden hover:text-[#123d45] sm:inline" href="/docs/compliance">Compliance</Link>
            <span className="h-4 w-px bg-[#dfe6e3]" aria-hidden />
            <span className="font-mono text-[11px] uppercase tracking-[0.12em]">Live brief · v0.9</span>
          </div>
        </div>
      </nav>
      {children}
    </div>
  );
}
