import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const landingDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(landingDir, "..");

/**
 * The shadcn registry is built and deployed by the editor app (`editor/public/r`).
 * This site proxies `/r/*` to it, so every install URL and registryDependency is
 * `https://blockcn.dev/r/…`, including pinned `/r/v0.1.0/…` paths.
 *
 * Docs live in the separate `docs` Next app (also under `/docs`). Set
 * `BLOCKCN_DOCS_ORIGIN` to that deployment so `/docs` on this host reaches it.
 */
const registryOrigin = (process.env.BLOCKCN_REGISTRY_ORIGIN ?? "https://blockycn.vercel.app").replace(/\/+$/, "");
const docsOrigin = (process.env.BLOCKCN_DOCS_ORIGIN ?? "").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  agentRules: false,
  async rewrites() {
    const rules = [{ source: "/r/:path*", destination: `${registryOrigin}/r/:path*` }];
    if (docsOrigin) {
      rules.push(
        { source: "/docs", destination: `${docsOrigin}/docs` },
        { source: "/docs/:path*", destination: `${docsOrigin}/docs/:path*` },
        { source: "/og/docs/:path*", destination: `${docsOrigin}/og/docs/:path*` },
        { source: "/llms.mdx/docs/:path*", destination: `${docsOrigin}/llms.mdx/docs/:path*` },
      );
    }
    return rules;
  },
  transpilePackages: ["@blockcn/editor"],
  outputFileTracingRoot: repoRoot,
  // The lockfile lives at the repo root. Turbopack has to use that root so
  // tsconfig paths into ../editor/src stay inside the project.
  turbopack: {
    root: repoRoot,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "avatar.vercel.sh",
      },
      {
        protocol: "https",
        hostname: "notion-avatars.netlify.app",
      },
      {
        protocol: "https",
        hostname: "assets.aceternity.com",
      },
    ],
  },
};

export default nextConfig;
