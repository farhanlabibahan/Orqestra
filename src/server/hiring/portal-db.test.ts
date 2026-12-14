// C-16: portal links against a real database (FR-M16-04). Runs only with TEST_DATABASE_URL.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { vi } from "vitest";

vi.mock("server-only", () => ({}));

const URL_ = process.env.TEST_DATABASE_URL;

describe.skipIf(!URL_)("portal tokens (database)", () => {
  let portal: typeof import("./portal");
  let client: import("@prisma/client").PrismaClient;
  const ids = { a: "", b: "" };

  beforeAll(async () => {
    process.env.DATABASE_URL = URL_;
    process.env.DEMO_ENABLED = "0";
    portal = await import("./portal");
    client = (await import("../db")).createClient(URL_!);
    const job = await client.job.create({ data: { title: "Portal test role", description: "For the portal test.", criteria: [], status: "OPEN" } });
    for (const k of ["a", "b"] as const) {
      const cand = await client.candidate.create({ data: { email: `portal-${k}-${Date.now()}@example.com`, name: `Candidate ${k.toUpperCase()}` } });
      const app = await client.application.create({ data: { jobId: job.id, candidateId: cand.id, stage: k === "a" ? "SCREEN" : "INTERVIEW" } });
      await client.consentRecord.create({ data: { applicationId: app.id, purpose: "recruitment", noticeVersion: "test" } });
      ids[k] = app.id;
    }
  });
  afterAll(async () => {
    if (!client) return;
    const appIds = [ids.a, ids.b].filter(Boolean);
    await client.loginToken.deleteMany({ where: { applicationId: { in: appIds } } });
    await client.consentRecord.deleteMany({ where: { applicationId: { in: appIds } } });
    const apps = await client.application.findMany({ where: { id: { in: appIds } }, select: { jobId: true, candidateId: true } });
    await client.application.deleteMany({ where: { id: { in: appIds } } });
    await client.candidate.deleteMany({ where: { id: { in: apps.map((a) => a.candidateId) } } });
    await client.job.deleteMany({ where: { id: { in: [...new Set(apps.map((a) => a.jobId))] } } });
    await client.$disconnect();
  });

  const tokenOf = (link: string) => link.split("/portal/")[1];

  it("candidate A's link shows A, never B, and stores only a hash", async () => {
    const la = tokenOf(await portal.createPortalLink(ids.a));
    const lb = tokenOf(await portal.createPortalLink(ids.b));
    const va = await portal.getPortalView(la);
    const vb = await portal.getPortalView(lb);
    expect(va.ok && va.view.candidateName).toBe("Candidate A");
    expect(va.ok && va.view.step).toBe("Being reviewed");
    expect(vb.ok && vb.view.candidateName).toBe("Candidate B");
    expect(await client.loginToken.count({ where: { tokenHash: la } })).toBe(0);
    // A's link cannot withdraw or export B.
    await portal.withdrawByToken(la);
    expect((await client.application.findUnique({ where: { id: ids.b } }))!.stage).toBe("INTERVIEW");
    const ex = await portal.exportByToken(la);
    expect(JSON.stringify(ex)).toContain("Candidate A");
    expect(JSON.stringify(ex)).not.toContain("Candidate B");
  });

  it("refuses an expired link and a made-up one", async () => {
    const lb = tokenOf(await portal.createPortalLink(ids.b, new Date(Date.now() - 8 * 86_400_000)));
    expect(await portal.getPortalView(lb)).toEqual({ ok: false, reason: "expired" });
    expect(await portal.getPortalView("x".repeat(43))).toEqual({ ok: false, reason: "invalid" });
    expect(await portal.getPortalView("../../etc")).toEqual({ ok: false, reason: "invalid" });
  });

  it("withdrawing sets REJECTED with the reason and withdraws consent", async () => {
    const a = await client.application.findUnique({ where: { id: ids.a }, include: { consents: true } });
    expect(a!.stage).toBe("REJECTED");
    expect(a!.rejectionReason).toBe("withdrawn_by_candidate");
    expect(a!.consents.every((c) => c.withdrawnAt)).toBe(true);
  });
});
