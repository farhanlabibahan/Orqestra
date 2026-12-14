import { describe, expect, it } from "vitest";
import { HANDOVER_SPEC } from "@/server/ai/providers/fixtures";
import { proposalSelect, renderProposal } from "./proposals";

const context = { adminIds: ["admin-a", "admin-b"], ownerIds: [] };

describe("agent proposal previews", () => {
  it("selects only the subject ID, referenced display tokens and the recipient path", () => {
    expect(proposalSelect(HANDOVER_SPEC)).toEqual({
      id: true,
      title: true,
      case: {
        select: {
          employee: {
            select: { user: { select: { name: true } }, manager: { select: { userId: true } } },
          },
        },
      },
    });
  });

  it("renders declared tokens, drops unknown tokens and falls back to both admins", () => {
    const spec = { ...HANDOVER_SPEC, output: { ...HANDOVER_SPEC.output, title: "{{task.title}} {{candidate.email}}" } };
    const row = { id: "task", title: "Client portal", case: { employee: { manager: null } }, candidate: { email: "private" } };
    expect(renderProposal(spec, row, context)).toMatchObject({
      subjectId: "task",
      title: "Client portal ",
      recipientUserIds: ["admin-a", "admin-b"],
    });
  });

  it("routes a manager’s preview to that manager", () => {
    const row = { id: "task", title: "Client portal", case: { employee: { manager: { userId: "manager" } } } };
    expect(renderProposal(HANDOVER_SPEC, row, context).recipientUserIds).toEqual(["manager"]);
  });
});
