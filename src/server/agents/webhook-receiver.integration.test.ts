import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const database = process.env.AUD012_TEST_DATABASE_URL;
if (database && !new URL(database).pathname.startsWith("/orqestra_aud012_")) throw new Error("AUD-012 requires its dedicated disposable database");

describe.skipIf(!database)("webhook polling with a disposable local receiver", () => {
  const secret = "aud012-only-webhook-secret";
  const seen = new Set<string>();
  let received = 0;
  let server: Server;
  let url: string;
  let client: import("@prisma/client").PrismaClient;
  let deliverDueWebhooks: typeof import("./webhooks").deliverDueWebhooks;
  let endpointId = "";
  let eventId = "";
  let storageDir = "";
  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", database!);
    vi.stubEnv("DEMO_ENABLED", "0");
    storageDir = await mkdtemp(path.join(tmpdir(), "orqestra-aud012-webhook-"));
    vi.stubEnv("STORAGE_DIR", storageDir);
    client = (await import("../db")).createClient(database!);
    ({ deliverDueWebhooks } = await import("./webhooks"));
    server = createServer(async (req, res) => {
      const parts: Buffer[] = [];
      for await (const part of req) parts.push(Buffer.from(part));
      const body = Buffer.concat(parts).toString("utf8");
      const signature = String(req.headers["x-orqestra-signature"] ?? "");
      const match = /^t=(\d+),v1=([a-f0-9]{64})$/.exec(signature);
      const now = Math.floor(Date.now() / 1000);
      const expected = match && createHmac("sha256", secret).update(`${match[1]}.${body}`).digest();
      const supplied = match && Buffer.from(match[2], "hex");
      if (!match || !expected || !supplied || Math.abs(now - Number(match[1])) > 300 || !timingSafeEqual(expected, supplied)) { res.writeHead(401).end(); return; }
      const id = (JSON.parse(body) as { id: string }).id;
      if (seen.has(id)) { res.writeHead(409).end(); return; }
      received++;
      if (received === 1) { res.writeHead(503).end(); return; }
      seen.add(id);
      res.writeHead(204).end();
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    if (endpointId) { await client.webhookDelivery.deleteMany({ where: { endpointId } }); await client.webhookEndpoint.deleteMany({ where: { id: endpointId } }); }
    if (eventId) await client.event.deleteMany({ where: { id: eventId } });
    await client?.$disconnect();
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    if (storageDir) await rm(storageDir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  });

  it("verifies signatures, retries a failed delivery and rejects stale and duplicate requests", async () => {
    const now = new Date();
    const verb = `aud012.${randomUUID()}`;
    const endpoint = await client.webhookEndpoint.create({ data: { url: "https://example.com/aud012", secret, verbs: [verb], createdAt: new Date(now.getTime() - 1000) } });
    endpointId = endpoint.id;
    const event = await client.event.create({ data: { verb, subjectType: "Job", subjectId: "fixture", at: now, meta: { private: "not sent" } } });
    eventId = event.id;
    let lastBody = "";
    let lastHeaders: Record<string, string> = {};
    // Deliberately inject a loopback sender: production still requires public HTTPS and validates DNS.
    const send = async (_target: string, body: string, headers: Record<string, string>) => {
      lastBody = body; lastHeaders = headers;
      return (await fetch(url, { method: "POST", body, headers })).status;
    };
    await deliverDueWebhooks(now, send);
    const failed = await client.webhookDelivery.findFirstOrThrow({ where: { endpointId, eventId } });
    expect(failed.status).toBe(503);
    expect(failed.nextAttemptAt?.getTime()).toBe(now.getTime() + 60_000);
    await deliverDueWebhooks(new Date(now.getTime() + 60_000), send);
    const success = await client.webhookDelivery.findFirstOrThrow({ where: { endpointId, eventId } });
    expect(success.status).toBe(204);
    expect(success.attempts).toBe(2);
    expect(lastBody).not.toContain("not sent");
    expect((await fetch(url, { method: "POST", body: lastBody, headers: lastHeaders })).status).toBe(409);
    const old = Math.floor(Date.now() / 1000) - 301;
    const stale = `t=${old},v1=${createHmac("sha256", secret).update(`${old}.${lastBody}`).digest("hex")}`;
    expect((await fetch(url, { method: "POST", body: lastBody, headers: { "X-Orqestra-Signature": stale } })).status).toBe(401);
    expect((await fetch(url, { method: "POST", body: `${lastBody} `, headers: lastHeaders })).status).toBe(401);
  });
});
