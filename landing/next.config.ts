import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const landingDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(landingDir, "..");

// Editor chrome re-exports `@/components/ui/*`. Landing's `@/*` alias wins
// while Next compiles that source, and these primitives are not part of the
// landing kit. Paths stay relative: Turbopack rejects absolute aliases.
const editorUiAlias = (name: string) => `../editor/src/components/ui/${name}.tsx`;

const nextConfig: NextConfig = {
  agentRules: false,
  transpilePackages: ["@blockcn/editor"],
  outputFileTracingRoot: repoRoot,
  // The lockfile lives at the repo root. Turbopack has to use that root so
  // tsconfig paths into ../editor/src stay inside the project.
  turbopack: {
    root: repoRoot,
    resolveAlias: {
      "@/components/ui/command": editorUiAlias("command"),
      "@/components/ui/dialog": editorUiAlias("dialog"),
      "@/components/ui/dropdown-menu": editorUiAlias("dropdown-menu"),
      "@/components/ui/input": editorUiAlias("input"),
      "@/components/ui/input-group": editorUiAlias("input-group"),
      "@/components/ui/popover": editorUiAlias("popover"),
      "@/components/ui/textarea": editorUiAlias("textarea"),
      "@/components/ui/tooltip": editorUiAlias("tooltip"),
    },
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
