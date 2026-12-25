import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { proxy } from "./proxy";

afterEach(() => vi.unstubAllEnvs());

describe("company app routing", () => {
  it("does not show the advertising page in demo mode", () => {
    vi.stubEnv("DEMO_SITE", "1");
    vi.stubEnv("NEXT_PUBLIC_SITE_MODE", "paths");
    vi.stubEnv("WORK_HOST", ""); vi.stubEnv("PUBLIC_HOST", "");
    const root = proxy(new NextRequest("http://localhost:3000/"));
    expect(root.headers.get("x-middleware-rewrite")).toBe("http://localhost:3000/jobs");
    expect(proxy(new NextRequest("http://localhost:3000/welcome/index.html")).status).toBe(404);
    expect(proxy(new NextRequest("http://localhost:3000/welcome")).status).toBe(404);
  });
});
