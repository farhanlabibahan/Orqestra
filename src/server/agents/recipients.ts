// Role recipient resolution (FR-M7-10). Pure: the caller loads user ids.
import type { AgentSource } from "@/lib/agent-spec";
import { sourceHasEmployee } from "./catalog";

export type RecipientContext = {
  /** User id of the manager of the employee the row belongs to, if any. */
  managerUserId?: string | null;
  adminIds: readonly string[];
  ownerIds: readonly string[];
};

const uniq = (ids: readonly string[]) => [...new Set(ids)];

/**
 * MANAGER: the row's employee's manager. With none, or when the source has no
 * employee, every Admin gets it so a proposal is never dropped silently.
 * ADMIN and OWNER: all users with that role.
 */
export function resolveRoleRecipients(
  source: AgentSource,
  role: "ADMIN" | "MANAGER" | "OWNER",
  ctx: RecipientContext,
): string[] {
  if (role === "ADMIN") return uniq(ctx.adminIds);
  if (role === "OWNER") return uniq(ctx.ownerIds);
  if (sourceHasEmployee(source) && ctx.managerUserId) return [ctx.managerUserId];
  return uniq(ctx.adminIds);
}

/** A catalog recipient field: the user id found on the row, else the same Admin fallback. */
export function resolveUserFieldRecipient(
  userId: string | null | undefined,
  ctx: Pick<RecipientContext, "adminIds">,
): string[] {
  return userId ? [userId] : uniq(ctx.adminIds);
}
