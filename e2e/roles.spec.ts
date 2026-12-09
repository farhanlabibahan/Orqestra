// A-8: the roles matrix in a browser. Each role opens only the pages its role allows (Plan 5.2).
import type { Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { enabled, launch, signedIn, text, USERS } from "./helpers";

const DENIED = "No access";

const MATRIX: { who: keyof typeof USERS; open: string[]; denied: string[] }[] = [
  { who: "owner", open: ["/employees", "/settings", "/audit", "/leave/team", "/settings/data", "/exit", "/exit/new"], denied: [] },
  { who: "admin", open: ["/employees", "/settings", "/audit", "/leave/team"], denied: [] },
  { who: "engManager", open: ["/employees", "/leave/team", "/attendance"], denied: ["/settings", "/audit", "/settings/data"] },
  { who: "engineer", open: ["/leave", "/attendance", "/dashboard"], denied: ["/employees", "/settings", "/audit", "/leave/team", "/settings/data"] },
];

describe.skipIf(!enabled)("roles matrix in the browser", () => {
  let browser: Browser;
  beforeAll(async () => { browser = await launch(); });
  afterAll(async () => { await browser?.close(); });

  for (const row of MATRIX) {
    it(`${row.who}: opens what the role allows and is refused the rest`, async () => {
      const { ctx, page } = await signedIn(browser, USERS[row.who]);
      for (const p of row.open) expect(await text(page, p), `${row.who} ${p}`).not.toContain(DENIED);
      for (const p of row.denied) expect(await text(page, p), `${row.who} ${p}`).toContain(DENIED);
      await ctx.close();
    });
  }

  it("the seeded exit case opens and shows its tasks (A-7)", async () => {
    const { ctx, page } = await signedIn(browser, USERS.admin);
    await page.goto(`${process.env.E2E_BASE_URL}/exit`);
    await page.locator('a[href^="/exit/c"]').first().click();
    await page.waitForURL(/\/exit\/c/, { timeout: 30_000 });
    const body = await page.locator("body").innerText();
    expect(body).not.toContain("This page couldn’t load");
    expect(body.toLowerCase()).toContain("handover");
    await ctx.close();
  });

  it("the employee page shows leave balances and the exit case; the day view takes a date; the rights route is guarded (FR-M2-05, FR-M3-05, FR-M17-01)", async () => {
    const base = process.env.E2E_BASE_URL;
    const { ctx, page } = await signedIn(browser, USERS.admin);
    await page.goto(`${base}/employees?q=Tasnim`);
    await page.getByRole("link", { name: "Tasnim Akter" }).click();
    await page.waitForURL(/\/employees\/c/, { timeout: 30_000 });
    const body = await page.locator("body").innerText();
    expect(body).toContain("Leave this year");
    expect(body).toContain("Open the exit case");

    await page.goto(`${base}/attendance?date=2026-12-01`);
    expect(await page.locator("input[type=date][name=date]").inputValue()).toBe("2026-12-01");
    expect(await page.locator("body").innerText()).not.toContain("This page couldn’t load");

    const res = await page.request.get(`${base}/api/rights?applicationId=does-not-exist`);
    expect([403, 404]).toContain(res.status());
    await ctx.close();

    const anon = await browser.newContext();
    const r2 = await anon.request.get(`${base}/api/rights?applicationId=x`);
    expect(r2.status()).toBe(403);
    await anon.close();
  });

  it("signed out, every app page sends the person to sign-in", async () => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    for (const p of ["/dashboard", "/employees", "/leave", "/settings"]) {
      await page.goto(`${process.env.E2E_BASE_URL}${p}`);
      expect(page.url()).toContain("/sign-in");
    }
    await ctx.close();
  });
});
