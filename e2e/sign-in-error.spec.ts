import { expect, it } from "vitest";
import { BASE, enabled, launch, USERS } from "./helpers";

it.skipIf(!enabled || process.env.E2E_EMPTY === "1")("does not expose a logbook reference for incorrect credentials", async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${BASE}/employee`, { waitUntil: "domcontentloaded", timeout: 90_000 });
    await page.locator("#email").fill(USERS.engineer);
    await page.locator("#password").fill("incorrect-fixture-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    const alert = page.getByRole("alert").filter({ hasText: "That email and password do not match." });
    await alert.waitFor();
    expect((await alert.innerText()).trim()).toBe("That email and password do not match.");
  } finally {
    await browser.close();
  }
}, 150_000);
