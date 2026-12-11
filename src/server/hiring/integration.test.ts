// Runs only when TEST_DATABASE_URL points at a migrated, disposable database.
import { afterAll, describe, expect, it } from "vitest";
import { seedHiring } from "../../../prisma/seed/hiring";
import { createClient } from "../db";

describe.skipIf(!process.env.TEST_DATABASE_URL)("hiring seed (database)", () => {
  const client = createClient(process.env.TEST_DATABASE_URL ?? "postgresql://unused");
  afterAll(() => client.$disconnect());

  it("creates one job with 8 applications, consents, chunks and the stored evaluation, and is idempotent", async () => {
    await seedHiring(client);
    await seedHiring(client);
    const jobs = await client.job.findMany({ where: { title: "Customer Support Team Lead" }, include: { applications: { include: { consents: true, documents: true } } } });
    expect(jobs).toHaveLength(1);
    expect(jobs[0].applications).toHaveLength(8);
    expect(jobs[0].applications.every((a) => a.consents.length === 1 && a.documents.length === 1)).toBe(true);
    const evals = await client.aiEvaluation.count({ where: { model: "fixture:demo" } });
    expect(evals).toBe(1);
    expect(await client.documentChunk.count()).toBeGreaterThan(0);
  });
});
