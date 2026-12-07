/**
 * Public shadcn registry origin (no trailing slash).
 *
 * Production stays `https://blockcn.dev/r`. A staging deploy sets
 * `BLOCKCN_REGISTRY_URL` or `NEXT_PUBLIC_REGISTRY_URL` to that site's `/r`
 * URL, or sets `NEXT_PUBLIC_SITE_URL` to the staging site. Install commands
 * and built `registryDependencies` then stay on staging.
 *
 * Keep this in sync with the call in `landing/lib/registry.ts` (that file
 * passes the public env vars in so the browser bundle can see them).
 */
export const PRODUCTION_REGISTRY_URL = "https://blockcn.dev/r";

const PRODUCTION_SITES = new Set(["https://blockcn.dev", "https://www.blockcn.dev"]);

/**
 * @param {{
 *   BLOCKCN_REGISTRY_URL?: string
 *   NEXT_PUBLIC_REGISTRY_URL?: string
 *   NEXT_PUBLIC_SITE_URL?: string
 * }} [env]
 */
export function registryUrl(env = process.env) {
  const explicit = String(env.BLOCKCN_REGISTRY_URL || env.NEXT_PUBLIC_REGISTRY_URL || "").trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const site = String(env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
  if (site && !PRODUCTION_SITES.has(site) && !site.startsWith("https://docs.")) return `${site}/r`;
  return PRODUCTION_REGISTRY_URL;
}

/** Point `https://blockcn.dev/r/…` URLs in registry JSON at `origin` (`…/r/`). */
export function rewriteRegistryHost(text, origin) {
  const base = origin.endsWith("/") ? origin : `${origin}/`;
  return text.replaceAll(`${PRODUCTION_REGISTRY_URL}/`, base);
}
