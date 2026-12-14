import { expect, it } from "vitest";
import { BASE, enabled, launch, signedIn, USERS } from "./helpers";
import { createClient } from "../src/server/db";

it.skipIf(!enabled)("serializes duplicate merger submissions without duplicating audit events", async () => {
  const db = createClient(process.env.DATABASE_URL!);
  const source = await db.department.create({ data: { name: `Parallel source ${Date.now()}` } });
  const target = await db.department.create({ data: { name: `Parallel target ${Date.now()}` } });
  const browser = await launch();
  const first = await signedIn(browser, USERS.owner);
  const second = await signedIn(browser, USERS.owner);
  try {
    for (const { page } of [first, second]) {
      await page.goto(`${BASE}/departments`, { waitUntil: "domcontentloaded" });
      const merger = page.getByRole("region", { name: "Department mergers" });
      await merger.getByLabel("Source department", { exact: true }).selectOption(source.id);
      await merger.getByLabel("Destination department", { exact: true }).selectOption(target.id);
      await merger.getByLabel(`Type ${source.name} to confirm`, { exact: true }).fill(source.name);
      await merger.getByRole("checkbox").check();
    }
    await Promise.all([first.page, second.page].map((page) => page.getByRole("button", { name: "Confirm merger", exact: true }).click()));
    await expect.poll(async () => (await db.department.findUniqueOrThrow({ where: { id: source.id } })).mergedIntoId).toBe(target.id);
    await Promise.all([first.page, second.page].map((page) => page.getByRole("region", { name: "Department mergers" }).locator('[role="status"], [role="alert"]').waitFor()));
    expect(await db.event.count({ where: { verb: "department.merged", subjectId: source.id } })).toBe(1);
  } finally { await first.ctx.close(); await second.ctx.close(); await browser.close(); await db.$disconnect(); }
}, 180000);
