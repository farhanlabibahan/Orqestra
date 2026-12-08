// Candidate and application writes (Plan 7.2). Owner: Person C.
// Consumed by B's CSV importer (M21). Signatures are frozen.
import { Prisma } from "@prisma/client";
import { requireRole } from "@/server/guard";
import { db } from "@/server/db";

export async function upsertCandidate(input: { email: string; name: string; phone?: string }): Promise<{ id: string }> {
  await requireRole("RECRUITER", "ADMIN", "OWNER");
  return upsertCandidateIn(db, input);
}

/** Same logic on any client or transaction. Existing candidates keep their name; a missing phone is filled in. */
export async function upsertCandidateIn(
  client: Pick<Prisma.TransactionClient, "candidate">,
  input: { email: string; name: string; phone?: string },
): Promise<{ id: string }> {
  const email = input.email.trim().toLowerCase();
  const phone = input.phone?.trim() || undefined;
  const row = await client.candidate.upsert({
    where: { email },
    create: { email, name: input.name.trim(), phone },
    update: phone ? { phone } : {},
    select: { id: true },
  });
  return { id: row.id };
}

/** One application per job and candidate: a second call returns the existing one. */
export async function createApplication(input: { jobId: string; candidateId: string; source?: string }): Promise<{ id: string }> {
  await requireRole("RECRUITER", "ADMIN", "OWNER");
  return createApplicationIn(db, input);
}

export async function createApplicationIn(
  client: Pick<Prisma.TransactionClient, "application">,
  input: { jobId: string; candidateId: string; source?: string },
): Promise<{ id: string }> {
  const where = { jobId_candidateId: { jobId: input.jobId, candidateId: input.candidateId } };
  const found = await client.application.findUnique({ where, select: { id: true } });
  if (found) return found;
  try {
    return await client.application.create({
      data: { jobId: input.jobId, candidateId: input.candidateId, source: input.source },
      select: { id: true },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const again = await client.application.findUnique({ where, select: { id: true } });
      if (again) return again;
    }
    throw e;
  }
}
