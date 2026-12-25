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
 *   so production install URLs stay `https://blockcn.dev/r/…` (including pinned
 *   `/r/v0.1.0/…` paths) even if the playground moves. A staging build sets
 *   BLOCKCN_REGISTRY_URL so those dependency URLs point at the staging site instead;
 * - the docs, on their own host. Old `/docs` links here redirect there.
 */
const nextConfig: NextConfig = {
  agentRules: false,
  // PostHog ingest paths end in a slash (/ingest/e/). Without this, Next answers
  // them with a 308 before the proxy forwards them.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      // Serve the same generated guide index on both sites.
      { source: "/llms.txt", destination: `${DOCS_ORIGIN}/llms.txt` },
      // `@blockcn` resolves to /r/{style}/{name}.json, with the project's components.json style.
      // Each component library gets the build written against its API (scripts/build-registry.mjs).
      {
        source: "/r/:style(radix-[a-z0-9-]+|new-york|new-york-v4|default)/:path*",
        destination: `${PLAYGROUND_URL}/r/radix/:path*`,
      },
      {
        source: "/r/:style(base-[a-z0-9-]+)/:path*",
        destination: `${PLAYGROUND_URL}/r/base/:path*`,
      },
      {
        source: "/r/:style(aria-[a-z0-9-]+)/:path*",
        destination: `${PLAYGROUND_URL}/r/aria/:path*`,
      },
      // /r/radix/…, /r/base/…, /r/aria/…, pinned versions, and the base-less /r/<item>.json (Radix).
      { source: "/r/:path*", destination: `${PLAYGROUND_URL}/r/:path*` },
    ];
  },
  async redirects() {
    return [
      { source: "/opengraph-image.png", destination: "/og.png", permanent: true },
      { source: "/twitter-image.png", destination: "/og.png", permanent: true },
      { source: "/docs", destination: `${DOCS_ORIGIN}/docs`, permanent: true },
      { source: "/docs/:path*", destination: `${DOCS_ORIGIN}/docs/:path*`, permanent: true },
    ];
  },
  transpilePackages: ["@blockcn/editor"],
  outputFileTracingRoot: repoRoot,
  // The lockfile lives at the repo root. Turbopack has to use that root so
  // tsconfig paths into ../editor/src stay inside the project.
  turbopack: {
    root: repoRoot,
    // This site is a Base UI project, so the hero editor uses the Base UI files
    // (`primitives.base.tsx`), as a Base UI install from the registry would.
    resolveExtensions: [".base.tsx", ".base.ts", ".tsx", ".ts", ".jsx", ".js", ".mjs", ".json"],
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
