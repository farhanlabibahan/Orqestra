// Single sign-on (FR-M22-01) against the local test provider that `npm run e2e` starts.
import type { Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BASE, enabled, launch } from "./helpers";

describe.skipIf(!enabled)("single sign-on", () => {
  let browser: Browser;
  beforeAll(async () => { browser = await launch(); });
  afterAll(async () => { await browser?.close(); });

  it("the employee entrance offers the provider and opens the employee portal as that person", async () => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${BASE}/employee`);
    const btn = page.getByRole("link", { name: /Test SSO/ }).or(page.getByRole("button", { name: /Test SSO/ }));
    await btn.first().click();
    await page.waitForURL("**/portal", { timeout: 60_000 });
    await page.getByRole("button", { name: "Account menu" }).click();
    expect(await page.locator("body").innerText()).toContain("Farzana");
    await ctx.close();
  });

  it("a tampered callback is refused with a plain message and no session", async () => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${BASE}/api/auth/oidc/callback?code=bad&state=bad`);
    await page.waitForURL(/error=sso/, { timeout: 30_000 });
    await page.goto(`${BASE}/dashboard`);
    expect(new URL(page.url()).pathname).toBe("/");
    await ctx.close();
  });
});
