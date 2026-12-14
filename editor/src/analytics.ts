const CONTROL = "a, button, [role='menuitem'], [role='option']";
// Document text, comments, and the writing surface are not click labels.
const SKIP =
  ".ProseMirror, [contenteditable='true'], [data-blockcn-comments], [data-blockcn-comments-sidebar], [data-comment-thread-view]";

function envString(name: string): string | undefined {
  const value = (import.meta.env as Record<string, unknown>)[name];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

/** The React guide's `VITE_POSTHOG_PROJECT_TOKEN`, then the names the other Blockcn apps use. */
export function playgroundProjectToken(env: Record<string, unknown>): string | undefined {
  for (const name of ["VITE_POSTHOG_PROJECT_TOKEN", "VITE_POSTHOG_KEY", "NEXT_PUBLIC_POSTHOG_KEY"]) {
    const value = env[name];
    if (typeof value === "string" && value.trim().startsWith("phc_")) return value.trim();
  }
  return undefined;
}

/** Same path the landing site and docs use. editor/vercel.json rewrites it to PostHog. */
export const ANALYTICS_PROXY_PATH = "/ingest";

const POSTHOG_CLOUD_HOSTS = new Set(["https://us.i.posthog.com", "https://eu.i.posthog.com"]);

/**
 * Ad blockers reject https://us.i.posthog.com/i/v0/e/. A cloud host, or no host,
 * uses /ingest on this origin, the same route as blockcn.dev. Any other host is used as given.
 */
export function analyticsApiHost(configured: string | undefined): string {
  const host = configured?.replace(/\/$/, "");
  if (!host || POSTHOG_CLOUD_HOSTS.has(host)) return ANALYTICS_PROXY_PATH;
  return configured ?? ANALYTICS_PROXY_PATH;
}

type PostHogClient = {
  init: (key: string, options: { api_host: string; ui_host: string; defaults: "2026-08-30" }) => void;
  capture: (event: string, properties: Record<string, string>) => void;
};

/**
 * Initializes the same posthog-js client the React provider receives.
 * Call this before the first render. Events sent before init are dropped.
 * A placeholder such as `<ph_project_api_key>` is not a key: PostHog would
 * answer 400 and 401, which the browser logs as errors.
 */
export function initPlaygroundPostHog(posthog: PostHogClient): boolean {
  const key = playgroundProjectToken(import.meta.env as Record<string, unknown>);
  if (!key) return false;
  posthog.init(key, {
    api_host: analyticsApiHost(envString("VITE_POSTHOG_HOST") ?? envString("NEXT_PUBLIC_POSTHOG_HOST")),
    ui_host: "https://us.posthog.com",
    defaults: "2026-08-30",
  });
  return true;
}

/** Button and link clicks outside the document. The provider's client must already be initialized. */
export function trackPlaygroundClick(
  posthog: { capture: PostHogClient["capture"] },
  event: MouseEvent,
) {
  const node = event.target;
  if (!(node instanceof Element)) return;
  const control = node.closest(CONTROL);
  if (!(control instanceof HTMLElement) || control.closest(SKIP)) return;
  const label = (control.getAttribute("aria-label") || control.innerText || "").replace(/\s+/g, " ").trim();
  if (!label || label.length > 120) return;
  const anchor = control instanceof HTMLAnchorElement ? control : control.closest("a");
  posthog.capture("clicked", {
    surface: "playground",
    label,
    ...(anchor instanceof HTMLAnchorElement ? { href: anchor.href.slice(0, 200) } : {}),
  });
}
