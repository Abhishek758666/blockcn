/**
 * Reads `?<param>=` from the current URL and removes it with
 * `history.replaceState`, so the value isn't left in the address bar,
 * history, bookmarks or Referer headers. Keep the result in memory only.
 * Demo convenience: production apps should fetch tokens from their backend.
 */
export function takeUrlParam(param: string): string | null {
  if (typeof window === "undefined") return null;
  const url = new URL(window.location.href);
  const value = url.searchParams.get(param);
  if (value === null) return null;
  url.searchParams.delete(param);
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  return value;
}
