import { createHash, randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser } from "playwright";
import { createClient } from "../src/server/db";
import { BASE, enabled, launch, signedIn, USERS } from "./helpers";

describe.skipIf(!enabled)("candidate portal rights", () => {
  let browser: Browser;
  const db = createClient(process.env.DATABASE_URL ?? "postgresql://unused");
  beforeAll(async () => { browser = await launch(); });
  afterAll(async () => { await browser?.close(); await db.$disconnect(); });

  it("downloads its own full export and records withdrawal through the portal", async () => {
    const job = await db.job.findFirstOrThrow();
    const a = await db.candidate.create({ data: { name: "Portal Rights A", email: `rights-a-${Date.now()}@example.invalid` } });
    const b = await db.candidate.create({ data: { name: "Portal Rights B", email: `rights-b-${Date.now()}@example.invalid` } });
    const app = await db.application.create({ data: { candidateId: a.id, jobId: job.id, stage: "SCREEN" } });
    await db.application.create({ data: { candidateId: b.id, jobId: job.id, stage: "SCREEN" } });
    await db.consentRecord.create({ data: { applicationId: app.id, purpose: "recruitment", noticeVersion: "v1" } });
    const token = randomBytes(32).toString("base64url");
    await db.loginToken.create({ data: { kind: "PORTAL", applicationId: app.id, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 86_400_000) } });
    const ctx = await browser.newContext();
    try {
      const page = await ctx.newPage();
      await page.goto(`${BASE}/portal/${token}`);
      await page.getByText("Portal Rights A", { exact: false }).waitFor();
      expect(await page.getByText("Portal Rights B", { exact: false }).count()).toBe(0);
      const response = await ctx.request.get(`${BASE}/portal/${token}/data`);
      expect(response.status()).toBe(200);
      const body = await response.text();
      expect(body).toContain("orqestra.data-export.v1");
      expect(body).toContain("Portal Rights A");
      expect(body).not.toContain("Portal Rights B");
      expect((await ctx.request.get(`${BASE}/portal/${"x".repeat(43)}/data`)).status()).toBe(404);
      expect((await ctx.request.get(`${BASE}/api/data/export?applicationId=${app.id}`)).status()).toBe(403);
      const employee = await signedIn(browser, USERS.engineer);
      const owner = await signedIn(browser, USERS.owner);
      try {
        expect((await employee.ctx.request.get(`${BASE}/api/data/export?applicationId=${app.id}`)).status()).toBe(403);
        expect((await owner.ctx.request.get(`${BASE}/api/data/export?applicationId=${app.id}`)).status()).toBe(200);
      } finally { await employee.ctx.close(); await owner.ctx.close(); }
      await page.getByRole("button", { name: "Withdraw my application" }).click();
      await page.getByRole("button", { name: "Yes, withdraw" }).click();
      await page.getByText("Withdrawn", { exact: true }).first().waitFor();
      expect((await db.application.findUniqueOrThrow({ where: { id: app.id } })).rejectionReason).toBe("withdrawn_by_candidate");
      expect((await db.candidate.findUniqueOrThrow({ where: { id: a.id } })).name).toBe("Portal Rights A");
    } finally { await ctx.close(); }
  }, 90_000);
});
