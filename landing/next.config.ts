import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const landingDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(landingDir, "..");

const nextConfig: NextConfig = {
  agentRules: false,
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
