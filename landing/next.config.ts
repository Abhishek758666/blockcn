import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const landingDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(landingDir, "..");

import { DOCS_ORIGIN, PLAYGROUND_URL } from "./lib/site";

/**
 * Three sites (see .env.example):
 * - this landing page, which also serves the shadcn registry at `/r`;
 * - the editor playground, which builds the registry (`editor/public/r`) and is the proxy target,
 *   so every install URL and registryDependency stays `https://blockcn.com/r/…` (including
 *   pinned `/r/v0.1.0/…` paths) even if the playground moves;
 * - the docs, on their own host. Old `/docs` links here redirect there.
 */
const nextConfig: NextConfig = {
  agentRules: false,
  async rewrites() {
    return [{ source: "/r/:path*", destination: `${PLAYGROUND_URL}/r/:path*` }];
  },
  async redirects() {
    // Temporary while the domains settle; make permanent once they are final.
    return [
      { source: "/docs", destination: `${DOCS_ORIGIN}/docs`, permanent: false },
      { source: "/docs/:path*", destination: `${DOCS_ORIGIN}/docs/:path*`, permanent: false },
    ];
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
