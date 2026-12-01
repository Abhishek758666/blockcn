declare module "../../scripts/check-registry-install.mjs" {
  export const GZIP_LIMIT_KB: number;
  export const ALL_ITEMS_GZIP_LIMIT_KB: number;
  export const ALL_ITEMS: string[];
  export function rewriteRegistryText(text: string, origin: string): string;
  export function mainChunkGzipKb(assetsDir: string): number;
}

declare module "../../scripts/stamp-registry.mjs" {
  export function stampContent(content: string, itemName: string, version: string, filePath: string): string;
  export function versionedRegistryDependencies(deps: string[], versions: Record<string, string>): string[];
  export function stampRegistry(dir: string): string[];
}

declare module "../../scripts/check-public-docs.mjs" {
  export const CATEGORIES: string[];
  export function publicExports(file?: string): { name: string; summary: string; category: string }[];
  export function docProblems(exports?: { name: string; summary: string; category: string }[]): string[];
  export function renderPublicApi(exports?: { name: string; summary: string; category: string }[]): string;
}

declare module "../../scripts/check-registry-versions.mjs" {
  export function versionProblems(input: {
    items: { name: string; meta?: { version?: string }; files: { path: string }[] }[];
    baseItems: { name: string; meta?: { version?: string }; files: { path: string }[] }[];
    changed: Set<string>;
    changelog: string;
  }): string[];
}

declare module "../../scripts/tiptap-alignment.mjs" {
  export const TIPTAP_VERSION: string;
  export function installedTiptap(nodeModules: string): { name: string; version: string; dir: string }[];
  export function tiptapVersionProblems(packages: { name: string; version: string; dir: string }[]): string[];
}

declare module "../../scripts/build-registry.mjs" {
  type RegistryItem = {
    name: string;
    files: { path: string; type?: string; target?: string }[];
    registryDependencies?: string[];
    dependencies?: string[];
  };
  type Registry = { items: RegistryItem[] };
  export const LIBRARY_PACKAGES: Record<"radix" | "base" | "aria", string>;
  export function rebaseRegistryDependencies(deps: string[], library: string): string[];
  export function libraryRegistry(registry: Registry, library: "radix" | "base" | "aria"): Registry;
}
