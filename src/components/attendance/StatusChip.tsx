"use client";
import { useT } from "@/components/i18n/I18nProvider";
import { StatusPill } from "@/components/ui/Status";
import type { DayStatus } from "@/lib/hr-policy";

const map: Record<DayStatus, { tone: "success" | "warning" | "danger" | "neutral"; key: string }> = {
  on_time: { tone: "success", key: "status.on_time" },
  late: { tone: "warning", key: "status.late" },
  absent: { tone: "danger", key: "status.absent" },
  on_leave: { tone: "neutral", key: "status.on_leave" },
  weekend: { tone: "neutral", key: "status.weekend" },
  holiday: { tone: "neutral", key: "status.holiday" },
  upcoming: { tone: "neutral", key: "status.upcoming" },
};

export function DayStatusChip({ status }: { status: DayStatus }) {
  const t = useT();
  const m = map[status];
  return <StatusPill tone={m.tone}>{t(m.key)}</StatusPill>;
}
