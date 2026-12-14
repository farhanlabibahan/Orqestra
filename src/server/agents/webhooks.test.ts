import { createHmac } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { webhookUrl } from "./webhook-network";
import { deliverDueWebhooks, retryAt, webhookSignature } from "./webhooks";

it("signs the exact timestamp and message bytes and returns the scheduled retry times", () => {
  const now = new Date("2026-12-20T00:00:00Z");
  const timestamp = Math.floor(now.getTime() / 1_000);
  const body = '{"id":"example","verb":"job.created"}';
  const expected = createHmac("sha256", "example-secret").update(`${timestamp}.${body}`).digest("hex");
  expect(webhookSignature("example-secret", timestamp, body)).toBe(`t=${timestamp},v1=${expected}`);
  expect([1, 2, 3, 4, 5].map((attempt) => (retryAt(now, attempt)!.getTime() - now.getTime()) / 1_000))
    .toEqual([60, 300, 1_800, 7_200, 43_200]);
  expect(retryAt(now, 6)).toBeNull();
});

it.each(["http://example.com", "https://127.0.0.1", "https://[::1]", "https://169.254.169.254", "https://test.local", "https://user@example.com"])(
  "refuses unsafe or non-HTTPS webhook URL %s", (url) => {
    expect(() => webhookUrl(url)).toThrow("public HTTPS");
  },
);

const url = process.env.AGENT_TEST_DATABASE_URL;
describe.skipIf(!url)("webhooks with a test database", () => {
  beforeAll(() => {
    vi.stubEnv("DATABASE_URL", url!);
    vi.stubEnv("DEMO_ENABLED", "0");
  });
  afterAll(async () => {
    await db.$disconnect();
    vi.unstubAllEnvs();
  });

  it("leaves the event write independent, retries failed posts and stops at terminal failure", async () => {
    const verb = `test.webhook-${crypto.randomUUID()}`;
    const secret = "test-webhook-secret";
    const now = new Date();
    const endpoint = await db.webhookEndpoint.create({ data: {
      url: "https://example.com/webhook-fixture", secret, verbs: [verb], createdAt: new Date(now.getTime() - 1_000),
    } });
    const event = await db.event.create({ data: { at: now, verb, subjectType: "Job", subjectId: "fixture", meta: { private: "not delivered" } } });
    const send = vi.fn(async (_url: string, _body: string, _headers: Record<string, string>) => 503);
    expect(send).not.toHaveBeenCalled();
    let tick = now;
    for (let attempts = 1; attempts <= 6; attempts++) {
      await deliverDueWebhooks(tick, send);
      const delivered = await db.webhookDelivery.findFirstOrThrow({ where: { endpointId: endpoint.id, eventId: event.id } });
      expect(delivered).toMatchObject({ attempts, status: 503, deliveredAt: null, nextAttemptAt: retryAt(tick, attempts) });
      expect(send.mock.calls).toHaveLength(attempts);
      const [, body, headers] = send.mock.calls.at(-1)!;
      expect(JSON.parse(body)).not.toHaveProperty("meta");
      expect(headers["X-Orqestra-Signature"]).toBe(webhookSignature(secret, Math.floor(tick.getTime() / 1_000), body));
      tick = delivered.nextAttemptAt ?? new Date(tick.getTime() + 43_200_000);
    }
    await deliverDueWebhooks(tick, send);
    expect(send).toHaveBeenCalledTimes(6);
    expect(await db.webhookDelivery.count({ where: { endpointId: endpoint.id, eventId: event.id } })).toBe(1);
  });
});
