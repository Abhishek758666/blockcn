export interface LinkMetadata {
  url: string;
  title: string;
  description: string;
  image: string;
  favicon: string;
  siteName: string;
}

/** The app fetches this. The editor does not request the page itself. */
export type FetchMetadata = (url: string) => Promise<Partial<LinkMetadata>> | Partial<LinkMetadata>;

/** A single http(s) URL with no spaces and no userinfo, or null. */
export function loneUrl(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  return url.toString();
}

export function hostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function emptyMetadata(url: string): LinkMetadata {
  return { url, title: hostLabel(url), description: "", image: "", favicon: "", siteName: "" };
}
