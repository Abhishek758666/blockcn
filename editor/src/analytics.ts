import posthog from "posthog-js";

const CONTROL = "a, button, [role='menuitem'], [role='option']";
// Document text, comments, and the writing surface are not click labels.
const SKIP =
  ".ProseMirror, [contenteditable='true'], [data-blockcn-comments], [data-blockcn-comments-sidebar], [data-comment-thread-view]";

function envString(name: string): string | undefined {
  const value = (import.meta.env as Record<string, unknown>)[name];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

/**
 * The playground is a Vite app, so it uses posthog-js directly.
 * Same project key as the Next apps. No-op until that key is set.
 */
export function startAnalytics() {
  const key = envString("VITE_POSTHOG_KEY") ?? envString("NEXT_PUBLIC_POSTHOG_KEY");
  if (!key) return;
  const host = envString("VITE_POSTHOG_HOST") ?? envString("NEXT_PUBLIC_POSTHOG_HOST") ?? "https://us.i.posthog.com";
  posthog.init(key, {
    api_host: host,
    defaults: "2026-08-30",
  });
  trackClicks();
}

function trackClicks() {
  document.addEventListener("click", (event) => {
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
  });
}
