import type { CorsOptions } from "cors";
import { STREAM_PROTOCOL_HEADER } from "./ai/route.js";

const isLocalhost = (origin: string) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);

/** Hosts that ship this repo's editor. Allowed when CORS_ORIGINS is unset. */
const BLOCKCN_ORIGINS = ["https://playground.blockcn.dev", "https://blockcn.dev", "https://www.blockcn.dev"];

/**
 * CORS_ORIGINS is a comma-separated allowlist ("*" allows any origin). When
 * unset, localhost and the blockcn sites are allowed, so the playground can
 * call Ask AI on the API host. A set value replaces that list.
 */
export function originAllowlist(env: NodeJS.ProcessEnv = process.env): (origin: string) => boolean {
  const configured = env.CORS_ORIGINS?.split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);
  if (configured?.includes("*")) return () => true;
  return (origin) =>
    configured?.length ? configured.includes(origin) : isLocalhost(origin) || BLOCKCN_ORIGINS.includes(origin);
}

/**
 * Requests without an Origin header (curl, server-to-server) aren't affected;
 * CORS only governs browsers.
 *
 * `X-Blockcn-Stream` is exposed because the Ask AI client reads it to know a
 * plain-text stream may end with an error trailer; a cross-origin page can't
 * see response headers that aren't listed.
 */
export function corsOptions(env: NodeJS.ProcessEnv = process.env): CorsOptions {
  const allowed = originAllowlist(env);
  const exposedHeaders = [STREAM_PROTOCOL_HEADER];
  if (env.CORS_ORIGINS?.split(",").some((origin) => origin.trim() === "*")) return { origin: true, exposedHeaders };
  return {
    exposedHeaders,
    origin: (origin, done) => {
      if (!origin) return done(null, true);
      done(null, allowed(origin));
    },
  };
}
