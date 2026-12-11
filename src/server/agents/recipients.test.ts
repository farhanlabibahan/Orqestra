import { describe, expect, it } from "vitest";
import { resolveRoleRecipients, resolveUserFieldRecipient } from "./recipients";

const ctx = { adminIds: ["a1", "a2"], ownerIds: ["o1"] };

describe("role recipients (FR-M7-10)", () => {
  it("MANAGER with a manager on an employee source goes to that manager only", () => {
    expect(resolveRoleRecipients("exit_task", "MANAGER", { ...ctx, managerUserId: "m1" })).toEqual(["m1"]);
    expect(resolveRoleRecipients("leave_request", "MANAGER", { ...ctx, managerUserId: "m1" })).toEqual(["m1"]);
  });
  it("MANAGER with no manager goes to every Admin", () => {
    expect(resolveRoleRecipients("attendance", "MANAGER", { ...ctx, managerUserId: null })).toEqual(["a1", "a2"]);
    expect(resolveRoleRecipients("attendance", "MANAGER", ctx)).toEqual(["a1", "a2"]);
  });
  it("MANAGER on a source with no employee goes to every Admin even if a manager id is passed", () => {
    expect(resolveRoleRecipients("application", "MANAGER", { ...ctx, managerUserId: "m1" })).toEqual(["a1", "a2"]);
  });
  it("ADMIN means all admins and OWNER means all owners", () => {
    expect(resolveRoleRecipients("exit_task", "ADMIN", { ...ctx, managerUserId: "m1" })).toEqual(["a1", "a2"]);
    expect(resolveRoleRecipients("application", "OWNER", ctx)).toEqual(["o1"]);
  });
  it("does not duplicate ids", () => {
    expect(resolveRoleRecipients("exit_task", "ADMIN", { adminIds: ["a1", "a1"], ownerIds: [] })).toEqual(["a1"]);
  });
  it("a userField recipient is the id on the row, else every Admin", () => {
    expect(resolveUserFieldRecipient("u9", ctx)).toEqual(["u9"]);
    expect(resolveUserFieldRecipient(null, ctx)).toEqual(["a1", "a2"]);
  });
});
