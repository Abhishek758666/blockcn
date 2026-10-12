import type { CorsOptions } from "cors";

const isLocalhost = (origin: string) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);

/**
 * CORS_ORIGINS is a comma-separated allowlist ("*" allows any origin). When
 * unset, only localhost origins are allowed, which suits local development.
 */
export function originAllowlist(env: NodeJS.ProcessEnv = process.env): (origin: string) => boolean {
  const configured = env.CORS_ORIGINS?.split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);
  if (configured?.includes("*")) return () => true;
  return (origin) => (configured?.length ? configured.includes(origin) : isLocalhost(origin));
}

/**
 * Requests without an Origin header (curl, server-to-server) aren't affected;
 * CORS only governs browsers.
 */
export function corsOptions(env: NodeJS.ProcessEnv = process.env): CorsOptions {
  const allowed = originAllowlist(env);
  if (env.CORS_ORIGINS?.split(",").some((origin) => origin.trim() === "*")) return { origin: true };
  return {
    origin: (origin, done) => {
      if (!origin) return done(null, true);
      done(null, allowed(origin));
    },
  };
}
