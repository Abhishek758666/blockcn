/** An absolute origin from the environment, without a trailing slash. */
function origin(value: string | undefined, fallback: string): string {
  return (value?.trim() || fallback).replace(/\/+$/, "");
}

/**
 * Public address of this site, for absolute URLs in metadata (social cards, sitemap).
 * Production serves https://www.blockcn.dev; the apex host redirects there.
 */
export const SITE_URL = (() => {
  const url = origin(process.env.NEXT_PUBLIC_SITE_URL, "https://www.blockcn.dev");
  return url === "https://blockcn.dev" ? "https://www.blockcn.dev" : url;
})();

export const SOCIAL_IMAGE = { url: "/og.png", width: 1200, height: 630, alt: "Blockcn editor with AI, whiteboard and collaboration" };

/** The docs app's host. Its pages live under /docs. */
export const DOCS_ORIGIN = origin(process.env.NEXT_PUBLIC_DOCS_URL, "https://docs.blockcn.dev");

/** The docs are another site: use a plain link, not next/link. */
export const DOCS_URL = `${DOCS_ORIGIN}/docs`;

/** The editor playground. It also serves the registry build, which this site proxies at /r. */
export const PLAYGROUND_URL = origin(process.env.NEXT_PUBLIC_PLAYGROUND_URL, "https://playground.blockcn.dev");

export const GITHUB_URL = "https://github.com/Abhishek758666/blockcn";

/** Where the Sponsor page sends people. Payment happens there: this site has no backend for it. */
export const SPONSOR_URL = origin(
  process.env.NEXT_PUBLIC_SPONSOR_URL,
  "https://buymemomo.com/blockcn",
);

/** Name of the platform behind SPONSOR_URL, for button labels. */
export const SPONSOR_PLATFORM = "Buy Me Momo";

/** The author, credited in the footer. */
export const AUTHOR_NAME = "Abhishek";
export const AUTHOR_URL = "https://www.abhishekhati.com.np/";
