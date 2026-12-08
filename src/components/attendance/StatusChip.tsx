import { StatusPill } from "@/components/ui/Status";
import type { DayStatus } from "@/lib/hr-policy";

const map: Record<DayStatus, { tone: "success" | "warning" | "danger" | "neutral"; label: string }> = {
  on_time: { tone: "success", label: "On time" },
  late: { tone: "warning", label: "Late" },
  absent: { tone: "danger", label: "Absent" },
  on_leave: { tone: "neutral", label: "On leave" },
  weekend: { tone: "neutral", label: "Weekend" },
  holiday: { tone: "neutral", label: "Holiday" },
  upcoming: { tone: "neutral", label: "Not yet" },
};

export function DayStatusChip({ status }: { status: DayStatus }) {
  const m = map[status];
  return <StatusPill tone={m.tone}>{m.label}</StatusPill>;
}
