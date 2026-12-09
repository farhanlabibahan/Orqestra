"use client";
import { useT } from "@/components/i18n/I18nProvider";
import { StatusPill } from "@/components/ui/Status";
import type { LeaveState } from "@/lib/leave-rules";

const map = { PENDING: ["warning", "status.pending"], APPROVED: ["success", "status.approved"], REJECTED: ["danger", "status.rejected"], CANCELLED: ["neutral", "status.cancelled"] } as const;

export function LeaveChip({ state }: { state: LeaveState }) {
  const t = useT();
  const [tone, key] = map[state];
  return <StatusPill tone={tone}>{t(key)}</StatusPill>;
}
