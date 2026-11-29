import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const landingDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(landingDir, "..");

/**
 * The shadcn registry is built and deployed by the editor app (`editor/public/r`).
 * This site proxies `/r/*` to it, so every install URL and registryDependency is
 * `https://blockcn.dev/r/…`, including pinned `/r/v0.1.0/…` paths.
 */
const registryOrigin = (process.env.BLOCKCN_REGISTRY_ORIGIN ?? "https://blockycn.vercel.app").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  agentRules: false,
  async rewrites() {
    return [{ source: "/r/:path*", destination: `${registryOrigin}/r/:path*` }];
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
