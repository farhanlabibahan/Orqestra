import { modelBase } from "@/lib/model-discovery";

export function trustedModelService(base: URL, provider: string, env: Record<string, string | undefined> = process.env): boolean {
  const configured = modelBase(env.AI_SERVICE_URL ?? "");
  return (configured?.href === base.href && (env.AI_PROVIDER ?? "mock") === provider)
    || (provider === "anthropic" && base.href === "https://api.anthropic.com/v1")
    || (provider === "http" && base.href === "https://api.openai.com/v1");
}

/** Never forward a server key to a different provider or base URL. */
export function modelServiceToken(base: URL, provider: string, env: Record<string, string | undefined> = process.env): string | undefined {
  if (env.AI_PROVIDER !== provider) return undefined;
  const configured = modelBase(env.AI_SERVICE_URL ?? "");
  if (configured ? configured.href === base.href : provider === "anthropic" && base.href === "https://api.anthropic.com/v1") return env.AI_SERVICE_TOKEN;
  return undefined;
}
