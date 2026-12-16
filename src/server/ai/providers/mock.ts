// Deterministic, keyword-driven mock provider (Plan 8.12, AI-07). Needs no env and no network,
// so tests, CI and the offline demo behave the same every time.
import type { CompileOut, DraftCriteriaOut, EvaluateIn, EvaluateOut } from "../schemas";
import { ABSENCE_SPEC, HANDOVER_SPEC, LATE_SPEC, LEAVE_CHASER_SPEC, MISSED_CHECKOUT_SPEC, OVERDUE_EXIT_TASK_SPEC, STALE_APPLICATION_SPEC, UPCOMING_LEAVE_SPEC } from "./fixtures";
import type { Provider } from "./types";

const OUTSIDE_EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const PAY = /\b(salary|salaries|pay|paid|payroll|wage|wages)\b/i;
const SENSITIVE = /\b(email|e-mail|phone|address|r[ée]sum[ée]|cv|private|note|notes|reason|reasons|evaluation|rank|score|scorecard|rating|religion|nationality|born|password|token|url|link|website|external|compensation|offer|salary|personal)\b|https?:|www\./i;
const WRITE_REQUEST = /^\s*(?:please\s+)?(?:approve|reject|cancel|update|change|delete|modify|assign)\b/i;

export function mockCompile(request: string): CompileOut {
  const r = request.toLowerCase();
  const unsupported: string[] = [];
  if (PAY.test(r)) unsupported.push("Pay and salary data is not available to agents.");
  if (OUTSIDE_EMAIL.test(request)) unsupported.push("Agents cannot send to addresses outside the organisation.");
  if (WRITE_REQUEST.test(request)) unsupported.push("Agents can propose actions for review. They cannot change records.");
  if (unsupported.length) return { spec: null, assumptions: [], unsupported };

  if (r.includes("handover")) {
    return {
      spec: HANDOVER_SPEC,
      assumptions: ["Soon means within 5 working days of the last working day.", "Checked every weekday at 09:00."],
      unsupported: [],
    };
  }
  if (/\blate\b/.test(r)) {
    return {
      spec: LATE_SPEC,
      assumptions: ["Arrived late means the late flag stored at check-in.", "Checked every weekday at 11:00."],
      unsupported: [],
    };
  }
  if (r.includes("pending") && r.includes("leave")) {
    return {
      spec: LEAVE_CHASER_SPEC,
      assumptions: ["Waiting means created more than 2 days ago.", "Checked every weekday at 10:00."],
      unsupported: [],
    };
  }
  // Issue #24: more everyday requests, so the offline demo is useful beyond the three prompt examples.
  // Anything touching personal or protected data, rankings, links or other systems is never matched here.
  if (SENSITIVE.test(r)) {
    return { spec: null, assumptions: [], unsupported: ["Agents cannot read personal or protected details, rank people, or reach outside Orqestra."] };
  }
  if (/check(?:ed)?[\s-]?out|clock(?:ed)?[\s-]?out/.test(r)) {
    return { spec: MISSED_CHECKOUT_SPEC, assumptions: ["Missing check-out means checked in on an earlier day with no check-out.", "Checked every weekday at 09:00."], unsupported: [] };
  }
  if (/\b(absen\w*|away|off today|out of office|on leave today|who is off)\b/.test(r)) {
    return {
      spec: ABSENCE_SPEC,
      assumptions: ["Absence means approved leave starting today.", "Days with no check-in are not stored as records, so unplanned absences are not listed.", "Checked every weekday at 09:30."],
      unsupported: [],
    };
  }
  if (/\b(upcoming|coming up|starts? soon|next week)\b/.test(r) && r.includes("leave")) {
    return { spec: UPCOMING_LEAVE_SPEC, assumptions: ["Soon means within 3 working days.", "Checked every weekday at 10:00."], unsupported: [] };
  }
  if (/\b(overdue|past due|late)\b/.test(r) && /\b(exit|offboard\w*|access|asset|laptop|task)\b/.test(r)) {
    return { spec: OVERDUE_EXIT_TASK_SPEC, assumptions: ["Overdue means an open exit task whose due date has passed.", "Checked every weekday at 09:00."], unsupported: [] };
  }
  if (/\b(application|applicant|candidate|hiring|pipeline)s?\b/.test(r)) {
    return { spec: STALE_APPLICATION_SPEC, assumptions: ["Stuck means in Applied or Screen for more than 7 days.", "Checked every weekday at 10:00."], unsupported: [] };
  }
  return {
    spec: null,
    assumptions: [],
    unsupported: ["The demo AI understands requests about absence, late arrivals, missed check-outs, pending or upcoming leave, handovers, overdue exit tasks and stuck applications. Try one of those."],
  };
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const WINDOW = 120;

/** Supported when the first three words of the label occur in a source; quote is the 120-char window around it. */
export function mockEvaluate(input: EvaluateIn): EvaluateOut {
  const results = input.criteria.map((c) => {
    const words = c.label
      .trim()
      .split(/\s+/)
      .slice(0, 3)
      .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
      .filter(Boolean);
    if (words.length) {
      const re = new RegExp(words.map(escapeRe).join("[^\\p{L}\\p{N}]+"), "iu");
      for (const s of input.sources) {
        const m = re.exec(s.text);
        if (!m) continue;
        const pad = Math.max(0, Math.floor((WINDOW - m[0].length) / 2));
        let start = Math.max(0, m.index - pad);
        const end = Math.min(s.text.length, start + WINDOW);
        start = Math.max(0, end - WINDOW);
        const quote = s.text.slice(start, end).trim();
        return { id: c.id, label: c.label, supported: true, quote, sourceId: s.id };
      }
    }
    return { id: c.id, label: c.label, supported: false, quote: null, sourceId: null };
  });
  const found = results.filter((r) => r.supported);
  const missing = results.filter((r) => !r.supported);
  return {
    summary: `Reviewed the supplied text for the ${input.jobTitle.slice(0, 80)} role. ${found.length} of ${results.length} criteria have a matching passage.`,
    strengths: found.slice(0, 5).map((r) => `Passage found for: ${r.label}`.slice(0, 300)),
    concerns: missing.slice(0, 5).map((r) => `No evidence found for: ${r.label}`.slice(0, 300)),
    questions: missing.slice(0, 6).map((r) => `Can you describe your experience with: ${r.label}`.slice(0, 300)),
    criteria: results.map(({ id, supported, quote, sourceId }) => ({ id, supported, quote, sourceId })),
  };
}

export function mockDraftCriteria(jobTitle: string): DraftCriteriaOut {
  const t = jobTitle.trim().slice(0, 50) || "this role";
  return {
    criteria: [
      { label: `Has hands-on experience doing the work of a ${t}`, must: true },
      { label: "Has delivered a project from start to finish", must: true },
      { label: "Has worked with a team or across teams", must: false },
      { label: "Can show a measurable result from past work", must: false },
      { label: "Has written clear documentation or reports", must: false },
    ],
  };
}

export const mockProvider: Provider = async (call) => {
  const input = JSON.parse(call.user) as Record<string, unknown>;
  let out: unknown;
  switch (call.task) {
    case "compile-agent":
      out = mockCompile(String(input.request ?? ""));
      break;
    case "evaluate":
      out = mockEvaluate(input as unknown as EvaluateIn);
      break;
    case "draft-criteria":
      out = mockDraftCriteria(String(input.jobTitle ?? ""));
      break;
  }
  const text = JSON.stringify(out);
  return {
    text,
    tokensIn: Math.ceil((call.system.length + call.user.length) / 4),
    tokensOut: Math.ceil(text.length / 4),
  };
};
