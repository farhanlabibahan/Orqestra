// Builds an EvaluateIn from stored documents with identity removed (AI-10, AI-11).
// The candidate's name is used only to redact; it is never placed in the request.
import { redact } from "./redact";
import type { EvaluateIn, CriterionInput } from "./schemas";

export function buildEvaluateInput(args: {
  jobTitle: string;
  criteria: CriterionInput[];
  candidateName: string;
  documents: { id: string; type: "resume" | "application"; text: string }[];
}): EvaluateIn {
  return {
    jobTitle: args.jobTitle,
    criteria: args.criteria.map(({ id, label, must }) => ({ id, label, must })),
    sources: args.documents.map((d) => ({
      id: d.id,
      type: d.type,
      text: redact(d.text, args.candidateName).slice(0, 24000),
    })),
  };
}
