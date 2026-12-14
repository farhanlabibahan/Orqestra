import { join } from "node:path";
import type { Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BASE, enabled, launch, signedIn, USERS } from "./helpers";

describe.skipIf(!enabled)("workspace sidebar", () => {
  let browser: Browser;
  beforeAll(async () => { browser = await launch(); });
  afterAll(async () => { await browser?.close(); });

  it("keeps one active destination, collapses persistently and handles the mobile drawer", async () => {
    const { ctx, page } = await signedIn(browser, USERS.owner);
    const capture = async (name: string) => {
      const dir = process.env.ORQ_SIDEBAR_SHOTS;
      if (dir) await page.screenshot({ path: join(dir, `orq-sidebar-${name}.png`), animations: "disabled" });
    };
    try {
      await page.goto(`${BASE}/settings/database`, { waitUntil: "domcontentloaded" });
      const sidebar = page.locator("#workspace-sidebar");
      const active = sidebar.locator('[aria-current="page"]');
      await active.waitFor();
      expect(await active.count()).toBe(1);
      expect(await active.innerText()).toBe("Database");
      await sidebar.getByRole("link", { name: "Logbook" }).hover();
      await capture("desktop");
      await sidebar.getByRole("button", { name: "Collapse sidebar" }).click();
      await sidebar.getByRole("button", { name: "Expand sidebar" }).waitFor();
      await page.reload({ waitUntil: "domcontentloaded" });
      await sidebar.getByRole("button", { name: "Expand sidebar" }).waitFor();
      expect(await sidebar.getAttribute("data-collapsed")).toBe("true");
      await capture("collapsed");
      await page.setViewportSize({ width: 390, height: 844 });
      const menu = page.getByRole("button", { name: "Open menu" });
      await menu.click();
      const drawer = page.getByRole("dialog");
      await drawer.getByRole("link", { name: "Database" }).waitFor();
      await capture("mobile");
      await page.keyboard.press("Escape");
      await drawer.waitFor({ state: "hidden" });
      expect(await menu.evaluate((button) => document.activeElement === button)).toBe(true);
    } finally { await ctx.close(); }
  });

  it("keeps employee navigation personal", async () => {
    const { ctx, page } = await signedIn(browser, USERS.engineer);
    try {
      const sidebar = page.locator("#workspace-sidebar");
      await sidebar.getByRole("link", { name: "My tasks" }).waitFor();
      expect(await sidebar.getByRole("link", { name: "Database" }).count()).toBe(0);
    } finally { await ctx.close(); }
  });
});
