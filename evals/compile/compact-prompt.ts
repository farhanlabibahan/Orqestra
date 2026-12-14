import { COMPILE_EXAMPLES } from "@/server/ai/providers/fixtures";
import type { CompileIn } from "@/server/ai/schemas";
import type { CatalogSummary } from "@/server/agents/catalog";

export const COMPACT_PROMPT_VERSION = "compile-agent-compact-v2";

export const COMPACT_SYSTEM_PROMPT = `Build a JSON rule for the request in the user message. You do not run the rule.
Read request, then choose the catalog source and fields that express it. If an allowed rule can express the request, fill spec. Return null only if no allowed part can be built. Do not copy assumptions or unsupported parts that the caller did not request. Outside recipients, record changes, personal traits and pay are never allowed.
Use only listed sources, operators, field keys and merge tokens. Conditions are joined with AND. Use eq for a single stage, in for alternatives, is_today for the current work date, and is_null for an unset field. Omit value for is_null, not_null and is_today. Use a manual trigger when the request says on demand. Use a schedule with 24-hour time when asked. A weekly schedule needs weekday 0–6 starting on Sunday. Use the manager role for an employee's manager.
Return only a JSON object with spec, assumptions and unsupported. Include version:1, name, job, source, trigger, conditions, output, and limits in every spec. Use up to 6 conditions and keep title and body free of addresses and URLs. If errors are supplied, fix them and return the full object.
Worked examples:
${COMPILE_EXAMPLES.map(({ request, output }) => JSON.stringify({ request, reply: output })).join("\n")}`;

export function compactUserInput(input: CompileIn) {
  const { sources, operators, ...rules } = input.catalog as CatalogSummary;
  const concise = Object.fromEntries(Object.entries(sources as Record<string, {
    description: string; fields: Record<string, { type: string; ops: string[]; values?: string[]; description: string }>;
    displayTokens: string[]; recipientFields: { field: string }[];
  }>).map(([name, source]) => [name, {
    description: source.description,
    fields: Object.fromEntries(Object.entries(source.fields).map(([key, entry]) => [key,
      [entry.type, entry.ops.join("|"), entry.description, ...(entry.values ? [entry.values.join("|")] : [])]])),
    displayTokens: source.displayTokens,
    recipientFields: source.recipientFields.map(({ field }) => field),
  }]));
  return { request: input.request, fieldFormat: ["type", "allowed operators", "meaning", "allowed values if any"],
    catalog: { sources: concise, operators: Object.keys(operators), ...rules }, errors: input.errors };
}
