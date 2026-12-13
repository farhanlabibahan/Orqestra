import type { CompileResult } from "./compile";
import { openPayload, sealPayload } from "./signed-payload";

type Compiled = Extract<CompileResult, { ok: true }>;

export function sealPreview(actorId: string, request: string, compiled: Compiled, agentId?: string) {
  return sealPayload("agent-preview", actorId, { request, compiled, agentId });
}

export function openPreview(actorId: string, token: string) {
  return openPayload<{ request: string; compiled: Compiled; agentId?: string }>("agent-preview", actorId, token, 25_000);
}
