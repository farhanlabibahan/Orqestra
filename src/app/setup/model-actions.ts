"use server";

import { modelBase, modelIds, ModelServiceSchema } from "@/lib/model-discovery";
import { modelServiceToken, trustedModelService } from "@/lib/trusted-model-service";
import { isLocalSetup, isLoopback } from "@/server/office-bootstrap";
import { isSetupComplete } from "@/server/org/setup";
import { actionIp, heavyActionThrottle, ipKey } from "@/server/throttle";

export async function discoverSetupModels(value: unknown): Promise<{ models?: string[]; browser?: boolean; error?: string }> {
  const input = ModelServiceSchema.safeParse(value);
  const base = input.success ? modelBase(input.data.url) : null;
  if (!input.success || !base || await isSetupComplete()) return { error: "Model discovery is unavailable for this address." };
  if (!heavyActionThrottle.hit(`models:${ipKey(await actionIp())}`).allowed) {
    return { error: "Too many model checks. Wait a moment and try again." };
  }
  const provider = input.data.provider;
  const approved = trustedModelService(base, provider) || (await isLocalSetup() && isLoopback(base.hostname));
  if (!approved) return { browser: true };
  try {
    const headers = new Headers({ accept: "application/json" });
    const token = modelServiceToken(base, provider);
    if (provider === "anthropic") {
      headers.set("anthropic-version", "2023-06-01");
      if (token) headers.set("x-api-key", token);
    } else if (token) headers.set("authorization", `Bearer ${token}`);
    const models = new Set<string>();
    const seen = new Set<string>();
    const signal = AbortSignal.timeout(8000);
    let cursor: string | undefined;
    do {
      const url = new URL(`${base.href}/models`);
      if (cursor) url.searchParams.set("after_id", cursor);
      const response = await fetch(url, { headers, signal, redirect: "error", cache: "no-store" });
      if (!response.ok) throw new Error();
      const payload = await response.json() as { has_more?: unknown; last_id?: unknown } | null;
      modelIds(payload).forEach((id) => models.add(id));
      cursor = provider === "anthropic" && payload?.has_more === true && typeof payload.last_id === "string" && !seen.has(payload.last_id) ? payload.last_id : undefined;
      if (cursor) seen.add(cursor);
    } while (cursor && seen.size < 20);
    return { models: [...models].sort() };
  } catch { return { error: "Couldn't list models. Check the service URL and credentials, or enter a model ID manually." }; }
}
