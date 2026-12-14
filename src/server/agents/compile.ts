// compileAgent(request): the bounded repair loop (Plan 8.7, FR-M7-12/14/15/16, AI-15/16).
// It returns a spec for human review and saves nothing, ever.
import { AgentSpecSchema, type AgentSpec } from "@/lib/agent-spec";
import { runTask } from "@/server/ai/client";
import type { CompileIn, CompileOut } from "@/server/ai/schemas";
import { COMPILE_AGENT_PROMPT_VERSION } from "@/server/ai/prompts";
import { catalogSummary, validateAgainstCatalog } from "./catalog";

export const MAX_COMPILE_CALLS = 3; // first attempt plus two repair rounds
export const REQUEST_MIN = 10;
export const REQUEST_MAX = 600;

export type CompileResult =
  | { ok: true; spec: AgentSpec; assumptions: string[]; unsupported: string[]; promptVersion: string }
  | { ok: false; assumptions: string[]; unsupported: string[]; errors: string[] };

export type CompileDeps = {
  run?: (task: "compile-agent", input: CompileIn) => Promise<CompileOut>;
  /** Existing department ids; only called when the spec names departments. */
  departmentIds?: () => Promise<string[]>;
};

const defaultDepartmentIds = async () => {
  const { db } = await import("@/server/db");
  return (await db.department.findMany({ where: { mergedIntoId: null }, select: { id: true } })).map((d) => d.id);
};

const fail = (errors: string[], assumptions: string[] = [], unsupported: string[] = []): CompileResult => ({
  ok: false,
  assumptions,
  unsupported,
  errors,
});

export async function compileAgent(request: string, deps: CompileDeps = {}): Promise<CompileResult> {
  const text = request.trim();
  if (text.length < REQUEST_MIN) return fail([`Describe the agent in at least ${REQUEST_MIN} characters.`]);
  if (text.length > REQUEST_MAX) return fail([`Keep the description under ${REQUEST_MAX} characters.`]);

  const run = deps.run ?? ((task, input) => runTask<CompileOut>(task, input));
  const loadDepartments = deps.departmentIds ?? defaultDepartmentIds;
  const catalog = catalogSummary();
  let errors: string[] | undefined;

  for (let round = 0; round < MAX_COMPILE_CALLS; round += 1) {
    // Only the sentence and the catalog summary go to the model: no record text (AI-12).
    const out = await run("compile-agent", { request: text, catalog, ...(errors ? { errors } : {}) });
    if (!out.spec) {
      return fail(
        ["Nothing in this request can be built with the data an agent is allowed to use."],
        out.assumptions,
        out.unsupported,
      );
    }
    const parsed = AgentSpecSchema.safeParse(out.spec);
    let issues: string[];
    if (!parsed.success) {
      issues = parsed.error.issues.map((i) => `${i.path.join(".") || "spec"}: ${i.message}`);
    } else {
      const scoped = !!parsed.data.scope?.departmentIds?.length;
      issues = validateAgainstCatalog(parsed.data, scoped ? { departmentIds: await loadDepartments() } : {});
      if (issues.length === 0) {
        return {
          ok: true,
          spec: parsed.data,
          assumptions: out.assumptions,
          unsupported: out.unsupported,
          promptVersion: COMPILE_AGENT_PROMPT_VERSION,
        };
      }
    }
    errors = issues;
  }
  return fail([
    "The assistant could not turn this request into a valid agent after 3 tries. Try a shorter request that names what to look at and when to run.",
    ...(errors ?? []),
  ]);
}
