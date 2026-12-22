import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A second dev server (for checks against a copy of the database) sets NEXT_DIST_DIR.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  ...(process.env.ORQESTRA_E2E_TSCONFIG ? { typescript: { tsconfigPath: process.env.ORQESTRA_E2E_TSCONFIG } } : {}),
  // Keep the dev-only badge away from the sidebar's collapse control.
  devIndicators: { position: "bottom-right" },
  async redirects() {
    return [{ source: "/audience/:path*", destination: "/work/audience/:path*", permanent: true }];
  },
  // Branding logos may be up to 2 MB (setup-schema LOGO_MAX_BYTES); the default 1 MB would reject them.
  // The privacy notice and the model card results are read from disk at run time. Vercel only ships files it can trace, so name them or applying fails there.
  outputFileTracingIncludes: { "/**": ["./src/content/**/*", "./evals/results/**/*"] },
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    // Piper's WebAssembly loader mentions Node's fs/path behind an environment check; the browser never takes that branch.
    resolveAlias: { fs: { browser: "./src/lib/voice/empty.ts" }, path: { browser: "./src/lib/voice/empty.ts" } },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
