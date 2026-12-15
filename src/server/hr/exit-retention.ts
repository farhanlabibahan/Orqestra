import type { PrismaClient } from "@prisma/client";
import { retentionCutoff, RETENTION_MONTHS } from "@/lib/retention";

/** Lock and recheck eligible cases before removing their tasks and the cases. */
export async function purgeExpiredExitCases(db: PrismaClient, now: Date, months = RETENTION_MONTHS): Promise<number> {
  const cutoff = retentionCutoff(now, months);
  return db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "ExitCase"
      WHERE state = 'DONE'
        AND ("closedAt" < ${cutoff} OR ("closedAt" IS NULL AND "legacyRetentionAnchorAt" < ${cutoff}))
      FOR UPDATE`;
    const ids = rows.map((row) => row.id);
    if (!ids.length) return 0;
    await tx.exitTask.deleteMany({ where: { caseId: { in: ids } } });
    return (await tx.exitCase.deleteMany({ where: { id: { in: ids }, state: "DONE" } })).count;
  });
}
