import { it, expect } from "vitest";
import { enabled, launch, signedIn, USERS } from "./helpers";

it.skipIf(!enabled)("keeps sidebar labels regular and signals selection with a blue icon", async () => {
  const browser = await launch();
  try {
    for (const email of [USERS.admin, USERS.owner, USERS.engineer]) {
      const selectedColor = email === USERS.owner ? "rgb(16, 63, 85)" : "rgb(8, 99, 120)";
      const { ctx, page } = await signedIn(browser, email);
      try {
        const rail = page.locator("#workspace-sidebar");
        const active = rail.locator('[aria-current="page"]');
        await active.waitFor();
        expect(await rail.locator("a").evaluateAll((nodes) => nodes.every((node) => getComputedStyle(node).fontWeight === "400"))).toBe(true);
        const inspect = async () => {
          await expect.poll(() => active.locator("svg").evaluate((node) => getComputedStyle(node).color)).toBe(selectedColor);
          expect(await active.evaluate((node) => getComputedStyle(node).borderRadius)).toBe("0px");
          await expect.poll(async () => {
            const box = (await rail.boundingBox())!;
            return Math.abs((await active.boundingBox())!.width - box.width);
          }).toBeLessThanOrEqual(1);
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
          await page.screenshot({ path: `${process.env.HOME}/.hermes/cache/scratch/orq-sidebar-regular.png`, animations: "disabled" });
          await rail.getByRole("button", { name: "Collapse sidebar" }).click();
          await rail.getByRole("button", { name: "Expand sidebar" }).waitFor();
          await inspect();
          await page.setViewportSize({ width: 390, height: 844 });
          await page.getByRole("button", { name: "Open menu" }).click();
          const drawer = page.getByRole("dialog");
          expect(await drawer.locator('[aria-current="page"]').evaluate((node) => getComputedStyle(node).fontWeight)).toBe("400");
          expect(await drawer.locator('[aria-current="page"] svg').evaluate((node) => getComputedStyle(node).color)).toBe(selectedColor);
          await page.screenshot({ path: `${process.env.HOME}/.hermes/cache/scratch/orq-sidebar-regular-mobile.png`, animations: "disabled" });
        }
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
}, 180000);
