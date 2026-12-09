import { StatusPill } from "@/components/ui/Status";
import type { LeaveState } from "@/lib/leave-rules";

const map = { PENDING: ["warning", "Waiting"], APPROVED: ["success", "Approved"], REJECTED: ["danger", "Declined"], CANCELLED: ["neutral", "Cancelled"] } as const;

export function LeaveChip({ state }: { state: LeaveState }) {
  const [tone, label] = map[state];
  return <StatusPill tone={tone}>{label}</StatusPill>;
}
