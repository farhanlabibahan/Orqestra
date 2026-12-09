"use client";
import { useT } from "@/components/i18n/I18nProvider";
import { StatusPill } from "@/components/ui/Status";
import type { TaskState } from "@/lib/exit-rules";

export function ExitStateChip({ state }: { state: TaskState }) {
  const t = useT();
  return state === "DONE" ? <StatusPill tone="success">{t("status.closed")}</StatusPill> : <StatusPill tone="neutral">{t("status.open")}</StatusPill>;
}

export function WarningChip() {
  const t = useT();
  return <StatusPill tone="warning">{t("status.handover_at_risk")}</StatusPill>;
}

export function TaskStateChip({ state, accepted }: { state: TaskState; accepted?: boolean }) {
  const t = useT();
  if (state === "DONE") return <StatusPill tone="success">{t("status.done")}</StatusPill>;
  if (accepted) return <StatusPill tone="neutral">{t("status.accepted")}</StatusPill>;
  return <StatusPill tone="neutral">{t("status.open")}</StatusPill>;
}
