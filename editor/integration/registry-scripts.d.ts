declare module "../../scripts/check-registry-install.mjs" {
  export const GZIP_LIMIT_KB: number;
  export function rewriteRegistryText(text: string, origin: string): string;
  export function mainChunkGzipKb(assetsDir: string): number;
}

declare module "../../scripts/stamp-registry.mjs" {
  export function stampContent(content: string, itemName: string, version: string, filePath: string): string;
  export function versionedRegistryDependencies(deps: string[], versions: Record<string, string>): string[];
  export function stampRegistry(dir: string): string[];
}

declare module "../../scripts/check-registry-versions.mjs" {
  export function versionProblems(input: {
    items: { name: string; meta?: { version?: string }; files: { path: string }[] }[];
    baseItems: { name: string; meta?: { version?: string }; files: { path: string }[] }[];
    changed: Set<string>;
    changelog: string;
  }): string[];
}
