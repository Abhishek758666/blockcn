/**
 * The demo talks to the example server for Ask AI, uploads, link unfurling,
 * collaboration, and version history. One origin covers all of them, so a
 * production build does not post Ask AI at the static host (that path 404s).
 *
 * `VITE_API_URL` is the origin (`https://api.blockcn.dev`). The specific
 * `VITE_*_URL` variables still win. With none of them set, a page on
 * `*.blockcn.dev` uses the public API; local dev keeps relative `/api/*`,
 * which the Vite server proxies to port 8001.
 */
export const BLOCKCN_API_ORIGIN = "https://api.blockcn.dev";

export interface DemoServerEnv {
  VITE_API_URL?: string;
  VITE_AI_URL?: string;
  VITE_UPLOAD_URL?: string;
  VITE_UNFURL_URL?: string;
  VITE_COLLAB_URL?: string;
}

export interface DemoServerEndpoints {
  /** Set when requests should leave this origin. */
  origin: string | null;
  /** Absolute Ask AI URL, or undefined to post to `/api/ai` on this origin. */
  ai?: string;
  upload?: string;
  unfurl?: string;
  /** WebSocket URL, including the local default. */
  collab: string;
  /** `/api/versions`, with no trailing slash. */
  versions?: string;
}

function originOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol === "wss:") url.protocol = "https:";
    else if (url.protocol === "ws:") url.protocol = "http:";
    return url.origin;
  } catch {
    return null;
  }
}

function hostedOrigin(hostname: string | null): string | null {
  if (!hostname) return null;
  if (hostname === "blockcn.dev" || hostname.endsWith(".blockcn.dev")) return BLOCKCN_API_ORIGIN;
  return null;
}

export function demoServerOrigin(env: DemoServerEnv, hostname?: string | null): string | null {
  const explicit = env.VITE_API_URL?.replace(/\/$/, "");
  if (explicit) return originOf(explicit) ?? explicit;
  for (const value of [env.VITE_UPLOAD_URL, env.VITE_UNFURL_URL, env.VITE_COLLAB_URL, env.VITE_AI_URL]) {
    const origin = originOf(value);
    if (origin) return origin;
  }
  const host = hostname === undefined && typeof window !== "undefined" ? window.location.hostname : hostname ?? null;
  return hostedOrigin(host);
}

function collabUrl(origin: string): string {
  const url = new URL(origin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = "/collaboration";
  url.search = "";
  url.hash = "";
  return url.toString().replace(/\/$/, "");
}

export function demoServerEndpoints(
  env: DemoServerEnv = import.meta.env as unknown as DemoServerEnv,
  hostname?: string | null,
): DemoServerEndpoints {
  const origin = demoServerOrigin(env, hostname);
  return {
    origin,
    ai: env.VITE_AI_URL || (origin ? `${origin}/api/ai` : undefined),
    upload: env.VITE_UPLOAD_URL || (origin ? `${origin}/api/upload` : undefined),
    unfurl: env.VITE_UNFURL_URL || (origin ? `${origin}/api/unfurl` : undefined),
    collab: env.VITE_COLLAB_URL || (origin ? collabUrl(origin) : "ws://localhost:8001/collaboration"),
    versions: origin ? `${origin}/api/versions` : undefined,
  };
}
