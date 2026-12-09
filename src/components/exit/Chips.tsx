import { StatusPill } from "@/components/ui/Status";
import type { TaskState } from "@/lib/exit-rules";

export function ExitStateChip({ state }: { state: TaskState }) {
  return state === "DONE" ? <StatusPill tone="success">Closed</StatusPill> : <StatusPill tone="neutral">Open</StatusPill>;
}

export function WarningChip() {
  return <StatusPill tone="warning">Handover at risk</StatusPill>;
}

export function TaskStateChip({ state, accepted }: { state: TaskState; accepted?: boolean }) {
  if (state === "DONE") return <StatusPill tone="success">Done</StatusPill>;
  if (accepted) return <StatusPill tone="neutral">Accepted</StatusPill>;
  return <StatusPill tone="neutral">Open</StatusPill>;
}
