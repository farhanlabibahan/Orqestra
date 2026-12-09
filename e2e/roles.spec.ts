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
