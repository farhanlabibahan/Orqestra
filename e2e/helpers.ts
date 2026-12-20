// Shared helpers for the browser tests. They talk to the app named in E2E_BASE_URL, which `npm run e2e`
// starts on a throwaway database filled with the demo company (every user has the same password).
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";

export const BASE = process.env.E2E_BASE_URL ?? "";
export const PASSWORD = "Correct-horse-12";
export const enabled = Boolean(BASE);

export const USERS = {
  owner: "amina.rahman@brightwave.example",
  admin: "rukhsana.parvin@brightwave.example",
  engManager: "tanvir.ahmed@brightwave.example",
  salesManager: "sohel.rana@brightwave.example",
  engineer: "rafiq.hasan@brightwave.example",
  engineer2: "sadia.islam@brightwave.example",
  salesperson: "farzana.yeasmin@brightwave.example",
};

export async function launch(): Promise<Browser> {
  return chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined });
}

function entranceForEmail(email: string): string {
  if (email === USERS.owner) return "/super-admin";
  if (email === USERS.admin) return "/admin";
  return "/employee";
}

/** A fresh browser session signed in as `email`. Each person gets their own context, so cookies never mix. */
export async function signedIn(browser: Browser, email: string): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(`${BASE}${entranceForEmail(email)}`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.fill("#email", email);
  await page.fill("#password", PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/(dashboard|portal)$/, { timeout: 60_000 });
  return { ctx, page };
}

export async function text(page: Page, path: string): Promise<string> {
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.locator('main [role="status"][aria-busy="true"]').first().waitFor({ state: "hidden", timeout: 60_000 });
  return page.locator("body").innerText();
}

/** Fill the two sections of the current job criteria editor. */
export async function fillCriteria(page: Page, labels: string[]): Promise<void> {
  const section = page.getByRole("region", { name: "Other criteria" });
  for (let i = 0; i < labels.length; i++) {
    if (i > 0) await section.getByRole("button", { name: "Add other criterion" }).click();
    await section.getByLabel(`Other criteria: criterion ${i + 1}`).fill(labels[i]);
  }
}

/** A Sunday at least `daysAhead` days from now (Sunday to Thursday are working days in the default policy). */
export function futureSunday(daysAhead = 30): string {
  const d = new Date(Date.now() + daysAhead * 86_400_000);
  while (d.getUTCDay() !== 0) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
