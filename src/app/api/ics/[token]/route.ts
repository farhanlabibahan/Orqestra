import { connection } from "next/server";
import { renderFeed } from "@/server/ics-feed";
import { feedThrottle, ipKey, requestIp, tooManyResponse } from "@/server/throttle";

// Calendar feed (FR-M22-02). The token in the address is the credential; unknown tokens get a plain 404.
export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  await connection();
  const rate = feedThrottle.hit(ipKey(requestIp(req.headers) ?? "local"));
  if (!rate.allowed) return tooManyResponse(rate.retryAfterMs);
  const { token } = await ctx.params;
  const body = await renderFeed(token.replace(/\.ics$/, ""));
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(body, { headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "private, max-age=300" } });
}
