// A-9: automated accessibility check on five pages (axe). Fails on serious or critical problems.
import AxeBuilder from "@axe-core/playwright";
import type { Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BASE, enabled, launch, signedIn, USERS } from "./helpers";

const PAGES = ["/dashboard", "/employees", "/attendance", "/leave", "/settings"];

describe.skipIf(!enabled)("accessibility (axe)", () => {
  let browser: Browser;
  beforeAll(async () => { browser = await launch(); });
  afterAll(async () => { await browser?.close(); });

  it("role entrances have no serious problems", async () => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    for (const p of ["/", "/super-admin", "/admin", "/employee"]) {
      expect((await page.request.get(`${BASE}${p}`, { timeout: 120_000 })).ok()).toBe(true);
      await page.goto(`${BASE}${p}`, { waitUntil: "domcontentloaded", timeout: 90_000 });
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${p} ${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    }
    await ctx.close();
  });

  it("the app pages have no serious problems", async () => {
    const { ctx, page } = await signedIn(browser, USERS.owner);
    const failures: string[] = [];
    for (const p of PAGES) {
      await page.goto(`${BASE}${p}`);
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(800);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      for (const v of r.violations.filter((x) => x.impact === "serious" || x.impact === "critical")) {
        failures.push(`${p} ${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`);
      }
    }
    expect(failures).toEqual([]);
    await ctx.close();
  });
});
