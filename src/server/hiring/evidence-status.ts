// Evidence statuses and the stored criteria JSON (FR-M10-04, -06, -08). Owner: Person C.
// Pure code: the core derives each status itself; the model never sets one.
import { z } from "zod";
import { quoteInSource } from "@/lib/evidence-normalise";

export const EVIDENCE_STATUSES = ["SELF_REPORTED", "VERIFIED", "NEEDS_VERIFICATION", "MISSING"] as const;
export type EvidenceStatus = (typeof EVIDENCE_STATUSES)[number];

/** One criterion as stored in AiEvaluation.criteria. There is no score field anywhere (FR-M10-06). */
export const EvidenceItem = z.object({
  id: z.string(),
  label: z.string(),
  must: z.boolean(),
  status: z.enum(EVIDENCE_STATUSES),
  quote: z.string().nullable(),
  sourceType: z.string().nullable(),
  sourceId: z.string().nullable(),
  verifiedById: z.string().nullable(),
  verifiedAt: z.string().nullable(),
});
export type EvidenceItem = z.infer<typeof EvidenceItem>;
export const EvidenceItems = z.array(EvidenceItem);

/** Reads stored criteria JSON. Throws when a row does not have the expected shape (validated on read). */
export function parseEvidenceItems(json: unknown): EvidenceItem[] {
  // Older rows (the seed fixture) store an empty string for "no quote".
  const items = EvidenceItems.parse(json);
  return items.map((i) => ({ ...i, quote: i.quote === "" ? null : i.quote }));
}

export type ModelCriterion = { id: string; supported: boolean; quote: string | null; sourceId: string | null };
export type Source = { id: string; type: string; text: string };

/**
 * supported + quote found in the named source → SELF_REPORTED
 * supported + quote not found (or unknown source) → NEEDS_VERIFICATION
 * not supported → MISSING
 */
export function deriveStatus(item: Pick<ModelCriterion, "supported" | "quote" | "sourceId">, sources: Source[]): EvidenceStatus {
  if (!item.supported) return "MISSING";
  const source = sources.find((s) => s.id === item.sourceId);
  return source && quoteInSource(item.quote, source.text) ? "SELF_REPORTED" : "NEEDS_VERIFICATION";
}

/**
 * Builds the stored items, one per job criterion in the job's order. A criterion the model left out counts as MISSING.
 * `sources` must hold the texts the model was shown (after redaction), so the quote is checked against the same words.
 */
export function buildEvidenceItems(
  criteria: { id: string; label: string; must: boolean }[],
  modelItems: ModelCriterion[],
  sources: Source[],
): EvidenceItem[] {
  return criteria.map((c) => {
    const m = modelItems.find((x) => x.id === c.id);
    const status = m ? deriveStatus(m, sources) : "MISSING";
    const source = status === "MISSING" ? undefined : sources.find((s) => s.id === m?.sourceId);
    return {
      id: c.id,
      label: c.label,
      must: c.must,
      status,
      quote: status === "MISSING" ? null : (m?.quote ?? null),
      sourceType: source ? "document" : null,
      sourceId: status === "MISSING" ? null : (m?.sourceId ?? null),
      verifiedById: null,
      verifiedAt: null,
    };
  });
}

/** "4 of 6 sourced": SELF_REPORTED plus VERIFIED over all criteria (FR-M10-08). */
export function coverage(items: Pick<EvidenceItem, "status">[]): { sourced: number; total: number } {
  return {
    sourced: items.filter((i) => i.status === "SELF_REPORTED" || i.status === "VERIFIED").length,
    total: items.length,
  };
}

export const coverageText = (c: { sourced: number; total: number }) => `${c.sourced} of ${c.total} sourced`;
