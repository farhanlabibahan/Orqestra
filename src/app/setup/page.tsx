import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/ui/PageHeader";

// /setup (Plan 5.1): only while the Organisation table is empty, then 404.
// PHASE 0: the route exists; the empty-table check and the Owner form are Phase 1 (A).
export default function SetupPage() {
  if (process.env.ORQESTRA_SETUP_CLOSED === "1") notFound();
  return (
    <main className="mx-auto max-w-[560px] p-8">
      <ComingSoon title="First-run setup" module="M1" phase="Phase 1" />
    </main>
  );
}
