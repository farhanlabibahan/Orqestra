// A-12: the language switch works end to end in a browser: the page strings, the lang attribute, the saved choice.
import type { Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BASE, enabled, launch, signedIn, USERS } from "./helpers";

describe.skipIf(!enabled)("language switch (FR-M20-01)", () => {
  let browser: Browser;
  beforeAll(async () => { browser = await launch(); });
  afterAll(async () => { await browser?.close(); });

  it("switches the leave page to Bangla and back, and remembers the choice", async () => {
    const { ctx, page } = await signedIn(browser, USERS.engineer2);
    await page.goto(`${BASE}/leave`);
    expect(await page.locator("body").innerText()).toContain("My requests");

    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("button", { name: "বাংলা" }).click();
    await page.getByRole("main").getByRole("heading", { name: "আমার আবেদন", exact: true }).waitFor({ timeout: 30_000 });
    expect(await page.locator("div[lang]").first().getAttribute("lang")).toBe("bn");
    expect(await page.locator("body").innerText()).not.toContain("My requests");

    // The choice is saved on the account: a new session in the same browser still shows Bangla.
    await page.goto(`${BASE}/attendance`);
    expect(await page.locator("body").innerText()).toContain("উপস্থিতি");

    await page.getByRole("button", { name: "অ্যাকাউন্ট মেনু" }).click();
    await page.getByRole("button", { name: "English" }).click();
    await page.getByRole("main").getByRole("heading", { name: "Attendance", exact: true }).waitFor({ timeout: 30_000 });
    await ctx.close();
  });
});
