import { LockKeyhole } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { getT } from "@/server/i18n";

/** Shown instead of a page the signed-in role may not open. The server functions refuse too; this is the friendly side. */
export async function NoAccess() {
  const t = await getT();
  return (
    <div>
      <PageHeader title={t("common.no_access")} />
      <div className="flex items-start gap-3 rounded-card border border-line bg-surface p-6">
        <LockKeyhole size={20} className="mt-0.5 text-muted" aria-hidden />
        <div>
          <p className="text-ink">{t("common.no_access_body")}</p>
          <Link href="/dashboard" className="mt-2 inline-block text-brand-strong underline underline-offset-4">{t("common.back_dashboard")}</Link>
        </div>
      </div>
    </div>
  );
}
