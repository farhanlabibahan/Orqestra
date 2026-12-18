import { it, expect } from "vitest";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { BASE, enabled, launch, signedIn, USERS } from "./helpers";

it.skipIf(!enabled)("keeps sidebar states edge-to-edge and pages free of horizontal overflow", async () => {
  const browser = await launch();
  const results: { route: string; width: number; rounded: string[] }[] = [];
  const shots = process.env.ORQ_BOXY_SHOTS;
  if (shots) await mkdir(shots, { recursive: true });
  try {
    const { ctx, page } = await signedIn(browser, USERS.owner);
    try {
      for (const route of ["/dashboard", "/employees", "/employees/new", "/departments", "/attendance", "/leave/team", "/exit", "/exit/new", "/hiring", "/pipeline", "/hiring/jobs/new", "/agents", "/agents/studio", "/inbox", "/reports", "/logbook", "/logbook/system", "/logbook/accounts", "/settings", "/settings/data", "/settings/database", "/portal", "/portal/attendance", "/portal/leave", "/portal/tasks"]) {
        await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 90000 });
        await page.locator("main").waitFor();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        results.push({ route, width: 1280, rounded: [] });
        expect(overflow, route).toBeLessThanOrEqual(1);
        const active = page.locator('#workspace-sidebar [aria-current="page"]');
        if (await active.count()) {
          const rail = (await page.locator("#workspace-sidebar").boundingBox())!;
          const item = (await active.boundingBox())!;
          expect(Math.abs(item.x - rail.x), route).toBeLessThanOrEqual(1);
          expect(Math.abs(item.width - rail.width), route).toBeLessThanOrEqual(1);
        }
        if (shots) await page.screenshot({ path: join(shots, `${route.slice(1).replaceAll("/", "-")}.png`), animations: "disabled" });
      }
      await page.goto(`${BASE}/hiring/jobs/new`);
      await page.setViewportSize({ width: 390, height: 844 });
      if (shots) await page.screenshot({ path: join(shots, "job-mobile.png"), animations: "disabled" });
      await page.getByRole("button", { name: "Open menu" }).click();
      const drawer = page.getByRole("dialog");
      await drawer.getByRole("link", { name: "Hiring", exact: true }).waitFor();
      const active = drawer.locator('[aria-current="page"]');
      const item = (await active.boundingBox())!;
      const rail = (await drawer.locator("aside").boundingBox())!;
      expect(Math.abs(item.width - rail.width)).toBeLessThanOrEqual(1);
      if (shots) await page.screenshot({ path: join(shots, "drawer-mobile.png"), animations: "disabled" });
      await page.keyboard.press("Escape");
    } finally { await ctx.close(); }
    {
    const page = await browser.newPage();
    try {
      for (const route of ["/", "/super-admin", "/admin", "/employee", "/set-password"]) {
        await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 90000 });
        const main = page.getByRole("main");
        await main.waitFor();
        if (shots) await page.screenshot({ path: join(shots, `public-${route.slice(1) || "home"}.png`), animations: "disabled" });
      }
    } finally { await page.close(); }
    }
    if (shots) await writeFile(join(shots, "verification.json"), JSON.stringify(results, null, 2));
  } finally { await browser.close(); }
}, 360000);
