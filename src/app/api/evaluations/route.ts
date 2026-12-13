// Evidence-checked review over HTTP (C-8). Owner: Person C.
//   POST { applicationId }       run the check   (Recruiter, Admin, Owner)
//   GET  ?applicationId=...      latest review    (Recruiter, Admin, Owner, Manager)
// Plain messages only, never a stack trace. No score field exists in any reply.
import { z } from "zod";
import { AiUnavailable } from "@/server/ai/client";
import { EvidenceError, evaluateApplication, getLatestEvaluation } from "@/server/evidence";
import { Forbidden, requireRole } from "@/server/guard";

const json = (body: unknown, status: number) => Response.json(body, { status });
const Body = z.object({ applicationId: z.string().min(1).max(64) });

const STATUS_FOR: Record<EvidenceError["code"], number> = {
  not_found: 404,
  no_consent: 409,
  no_text: 409,
  no_criteria: 409,
  not_verifiable: 409,
};

function failure(e: unknown): Response {
  if (e instanceof Forbidden) return json({ ok: false, error: "You do not have access to this." }, e.message === "signed out" ? 401 : 403);
  if (e instanceof AiUnavailable) return json({ ok: false, error: "AI is unavailable. You can continue manually.", aiUnavailable: true }, 503);
  if (e instanceof EvidenceError) return json({ ok: false, error: e.message }, STATUS_FOR[e.code]);
  console.error("evaluations route failed", e instanceof Error ? e.name : "unknown");
  return json({ ok: false, error: "Something went wrong. Please try again." }, 500);
}

export async function POST(req: Request) {
  try {
    const user = await requireRole("RECRUITER", "ADMIN", "OWNER");
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return json({ ok: false, error: "Send JSON with an applicationId." }, 400);
    }
    const parsed = Body.safeParse(body);
    if (!parsed.success) return json({ ok: false, error: "Send JSON with an applicationId." }, 400);
    const { evaluationId } = await evaluateApplication(parsed.data.applicationId, user.id);
    return json({ ok: true, evaluationId }, 201);
  } catch (e) {
    return failure(e);
  }
}

export async function GET(req: Request) {
  try {
    const applicationId = new URL(req.url).searchParams.get("applicationId");
    if (!applicationId) return json({ ok: false, error: "Add ?applicationId= to the address." }, 400);
    const evaluation = await getLatestEvaluation(applicationId);
    if (!evaluation) return json({ ok: false, error: "No review exists for this application yet." }, 404);
    return json({ ok: true, evaluation }, 200);
  } catch (e) {
    return failure(e);
  }
}
