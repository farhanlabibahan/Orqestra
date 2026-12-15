import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sendMail } from "./mail";

const smtp = process.env.AUD012_SMTP_URL;
const inbox = process.env.AUD012_MAILHOG_URL;
if ((smtp && !["127.0.0.1", "localhost", "[::1]"].includes(new URL(smtp).hostname)) ||
    (inbox && !["127.0.0.1", "localhost", "[::1]"].includes(new URL(inbox).hostname))) {
  throw new Error("AUD-012 SMTP fixtures must use loopback");
}
afterEach(() => vi.unstubAllEnvs());

describe.skipIf(!smtp || !inbox)("SMTP with disposable MailHog", () => {
  it("delivers a message to the test inbox and reports a refused connection", async () => {
    const marker = `aud012-${randomUUID()}`;
    vi.stubEnv("SMTP_URL", smtp!);
    expect(await sendMail("candidate@example.invalid", marker, "Synthetic verification message")).toEqual({ sent: true });
    const response = await fetch(`${inbox}/api/v2/messages`);
    expect(response.ok).toBe(true);
    expect(await response.text()).toContain(marker);
    vi.stubEnv("SMTP_URL", "smtp://127.0.0.1:1");
    expect(await sendMail("candidate@example.invalid", marker, "Synthetic verification message")).toEqual({ sent: false, reason: "The mail server did not accept the message." });
    vi.stubEnv("SMTP_URL", "");
    expect(await sendMail("candidate@example.invalid", marker, "Synthetic verification message")).toEqual({ sent: false, reason: "No mail server is configured." });
  });
});
