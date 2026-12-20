import { it, expect } from "vitest";
import { enabled, launch, signedIn, USERS } from "./helpers";

it.skipIf(!enabled)("marks the selected sidebar item through navigation and collapse", async () => {
  const browser = await launch();
  try {
    for (const email of [USERS.admin, USERS.owner, USERS.engineer]) {
      const { ctx, page } = await signedIn(browser, email);
      try {
        const rail = page.locator("#workspace-sidebar");
        const active = rail.locator('[aria-current="page"]');
        await active.waitFor();
        const inspect = async () => {
          await expect.poll(() => active.getAttribute("data-active")).toBe("true");
          expect(await active.locator("svg").evaluate((node) => getComputedStyle(node).color)).toBe("rgb(33, 78, 134)");
          await expect.poll(async () => {
            const box = (await rail.boundingBox())!;
            return box.width - (await active.boundingBox())!.width;
          }).toBeGreaterThanOrEqual(0);
        };
        await inspect();
        const other = rail.locator('a:not([aria-current="page"])').first();
        await other.hover();
        await inspect();
        const target = await other.getAttribute("href");
        await other.click();
        await expect.poll(() => active.getAttribute("href"), { timeout: 30_000 }).toBe(target);
        await inspect();
        if (email === USERS.admin) {
          await rail.getByRole("button", { name: "Collapse sidebar" }).click();
          await rail.getByRole("button", { name: "Expand sidebar" }).waitFor();
          await inspect();
          await page.setViewportSize({ width: 390, height: 844 });
          await page.getByRole("button", { name: "Open menu" }).click();
          const drawer = page.getByRole("dialog");
          expect(await drawer.locator('[aria-current="page"]').getAttribute("data-active")).toBe("true");
        }
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
}, 180000);
