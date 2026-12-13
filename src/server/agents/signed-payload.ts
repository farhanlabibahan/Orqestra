import { createHmac, timingSafeEqual } from "node:crypto";
import { getEnv } from "@/env";

function sign(scope: string, actorId: string, payload: string) {
  return createHmac("sha256", getEnv().AUTH_SECRET).update(`${scope}\0${actorId}\0${payload}`).digest();
}

export function sealPayload(scope: string, actorId: string, data: unknown) {
  const body = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${body}.${sign(scope, actorId, body).toString("base64url")}`;
}

export function openPayload<T>(scope: string, actorId: string, token: string, maxLength: number): T | null {
  if (token.length > maxLength) return null;
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra !== undefined) return null;
  const supplied = Buffer.from(signature, "base64url");
  const expected = sign(scope, actorId, body);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  return JSON.parse(Buffer.from(body, "base64url").toString()) as T;
}
