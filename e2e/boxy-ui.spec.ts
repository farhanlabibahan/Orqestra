import { it, expect } from "vitest";
import { BASE, enabled, launch, signedIn, USERS } from "./helpers";

it.skipIf(!enabled)("keeps workspace navigation usable across desktop and mobile layouts", async () => {
  const browser = await launch();
  try {
    const { ctx, page } = await signedIn(browser, USERS.owner);
    try {
      for (const route of ["/dashboard", "/employees", "/departments", "/attendance", "/leave/team", "/exit", "/hiring", "/pipeline", "/agents", "/agents/studio", "/inbox", "/settings"]) {
        await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 90_000 });
        const main = page.getByRole("main");
        await main.waitFor();
        const active = page.locator('#workspace-sidebar [aria-current="page"]');
        if (await active.count()) {
          expect(await active.count(), route).toBe(1);
          expect(await active.getAttribute("href"), route).toBeTruthy();
        }
        expect(await main.evaluate((node) => node.clientWidth > 0), route).toBe(true);
      }
      await page.goto(`${BASE}/hiring/jobs/new`);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole("button", { name: "Open menu" }).click();
      const drawer = page.getByRole("dialog");
      await drawer.getByRole("link", { name: "Hiring", exact: true }).waitFor();
      expect(await drawer.locator('[aria-current="page"]').count()).toBe(1);
      await page.keyboard.press("Escape");
      await drawer.waitFor({ state: "hidden" });
    } finally { await ctx.close(); }
  } finally { await browser.close(); }
}, 180000);
