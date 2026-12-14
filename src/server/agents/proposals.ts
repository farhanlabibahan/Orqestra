import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { OUTPUT_KINDS, SOURCES, type AgentSpec } from "@/lib/agent-spec";
import { CATALOG } from "./catalog";
import type { SubjectRow, SubjectSelect } from "./query";
import { resolveRoleRecipients, resolveUserFieldRecipient, type RecipientContext } from "./recipients";

const TOKEN = /\{\{\s*([^{}]*?)\s*\}\}/g;

function displayColumns(spec: AgentSpec) {
  const tokens = [...spec.output.title.matchAll(TOKEN), ...spec.output.body.matchAll(TOKEN)].map((match) => match[1]);
  return Object.values(CATALOG[spec.source].fields).filter((field) => field.display && tokens.includes(field.display));
}

function recipientColumn(spec: AgentSpec) {
  const { employeePath, recipientFields } = CATALOG[spec.source];
  const recipient = spec.output.recipient;
  if ("userField" in recipient) return recipientFields.find((field) => field === recipient.userField);
  if (recipient.role === "MANAGER" && employeePath) return `${employeePath}.manager.userId`;
}

export function proposalSelect(spec: AgentSpec) {
  const select: SubjectSelect & { id: true } = { id: true };
  const paths = displayColumns(spec).map(({ column }) => column);
  const recipient = recipientColumn(spec);
  if (recipient) paths.push(recipient);
  for (const path of paths) {
    const parts = path.split(".");
    const column = parts.pop()!;
    let current: SubjectSelect = select;
    for (const relation of parts) {
      const nested = current[relation];
      if (nested && nested !== true) {
        current = nested.select;
      } else {
        const next: SubjectSelect = {};
        current[relation] = { select: next };
        current = next;
      }
    }
    current[column] = true;
  }
  return select;
}

function readPath(row: SubjectRow, column: string): unknown {
  return column.split(".").reduce<unknown>((value, key) => {
    if (value && typeof value === "object" && Object.hasOwn(value, key)) {
      return (value as Record<string, unknown>)[key];
    }
  }, row);
}

export async function loadRecipientContext(client: Prisma.TransactionClient) {
  const users = await client.user.findMany({
    where: { active: true, role: { in: ["ADMIN", "SUPER_ADMIN"] } },
    select: { id: true, role: true },
    orderBy: { id: "asc" },
  });
  return {
    adminIds: users.filter(({ role }) => role === "ADMIN").map(({ id }) => id),
    ownerIds: users.filter(({ role }) => role === "SUPER_ADMIN").map(({ id }) => id),
  };
}

export function renderProposal(spec: AgentSpec, row: SubjectRow, context: RecipientContext) {
  const columns = new Map(displayColumns(spec).map((field) => [field.display, field.column]));
  const render = (text: string) => text.replace(TOKEN, (_match: string, token: string) => {
    const column = columns.get(token);
    const value = column ? readPath(row, column) : undefined;
    return typeof value === "string" || typeof value === "number" ? String(value) : "";
  });
  const recipient = spec.output.recipient;
  const column = recipientColumn(spec);
  const value = column ? readPath(row, column) : undefined;
  const userId = typeof value === "string" ? value : undefined;
  const recipientUserIds = "role" in recipient
    ? resolveRoleRecipients(spec.source, recipient.role, { ...context, managerUserId: userId })
    : resolveUserFieldRecipient(userId, context);
  return {
    subjectType: spec.source,
    subjectId: row.id,
    kind: spec.output.kind,
    severity: spec.output.severity,
    title: render(spec.output.title),
    body: render(spec.output.body),
    recipientUserIds,
  };
}

export type RenderedProposal = ReturnType<typeof renderProposal>;

const PreviewRows = z.array(z.object({
  subjectType: z.enum(SOURCES),
  subjectId: z.string(),
  title: z.string(),
  body: z.string(),
  kind: z.enum(OUTPUT_KINDS),
  severity: z.enum(["info", "attention"]),
  recipientUserIds: z.array(z.string()),
})).max(10);

export function readDryRunSample(summary: string | null): RenderedProposal[] {
  try {
    return PreviewRows.safeParse(JSON.parse(summary ?? "[]")).data ?? [];
  } catch {
    return [];
  }
}

export async function lookupRecipientNames(client: Prisma.TransactionClient, sample: RenderedProposal[]) {
  const ids = [...new Set(sample.flatMap(({ recipientUserIds }) => recipientUserIds))];
  const people = await client.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  return Object.fromEntries(people.map(({ id, name }) => [id, name]));
}
