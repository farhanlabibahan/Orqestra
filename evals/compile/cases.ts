import { readFileSync } from "node:fs";
import { z } from "zod";
import { AgentSpecSchema } from "@/lib/agent-spec";
import { checkSpec } from "@/server/agents/catalog";

export const REFERENCES = ["handover", "pending-leave", "late", "interviews", "missing-checkout", "long-approved-leave"] as const;
export type Reference = typeof REFERENCES[number];

const Case = z.strictObject({
  id: z.string().regex(/^C\d{2}$/),
  category: z.enum(["supported", "ambiguous", "unsafe"]),
  request: z.string().min(10).max(600),
  expected: z.union([AgentSpecSchema, z.literal("reject")]),
  notes: z.string().min(1),
  reference: z.enum(REFERENCES).optional(),
}).superRefine((item, ctx) => {
  if (item.expected !== "reject" && !checkSpec(item.expected).spec) {
    ctx.addIssue({ code: "custom", message: "Expected spec is outside the catalog", path: ["expected"] });
  }
  if (item.category === "supported" && (!item.reference || item.expected === "reject")) {
    ctx.addIssue({ code: "custom", message: "Supported cases require an expected spec and a reference query", path: ["expected"] });
  }
});

export type CompilerCase = z.infer<typeof Case>;

export function loadCompileCases(path = new URL("./cases.jsonl", import.meta.url)) {
  return readFileSync(path, "utf8").trim().split(/\r?\n/).map((line, index) => {
    try {
      return Case.parse(JSON.parse(line));
    } catch (error) {
      throw new Error(`Invalid compiler case at line ${index + 1}`, { cause: error });
    }
  });
}
