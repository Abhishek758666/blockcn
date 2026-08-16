export type VideoEmbed =
  | { kind: "youtube"; embedSrc: string }
  | { kind: "vimeo"; embedSrc: string }
  | { kind: "file"; src: string };

export function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(normalizeMediaUrl(value));
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function fileNameFromUrl(url: string): string {
  try {
    const path = new URL(normalizeMediaUrl(url)).pathname;
    const last = path.split("/").filter(Boolean).pop();
    return last ? decodeURIComponent(last) : url;
  } catch {
    return url;
  }
}

export function hostnameFromUrl(url: string): string {
  try {
    return new URL(normalizeMediaUrl(url)).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Adds https:// when a pasted URL is missing a protocol. */
export function normalizeMediaUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.includes(".") && !trimmed.includes(" ")) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

function youtubeIdFromUrl(url: URL): string | null {
  const host = url.hostname.replace(/^www\./, "");

  if (host === "youtu.be") {
    return url.pathname.split("/").filter(Boolean)[0] ?? null;
  }

  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "music.youtube.com" ||
    host === "youtube-nocookie.com"
  ) {
    if (url.pathname === "/watch") return url.searchParams.get("v");
    const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/);
    return match?.[1] ?? null;
  }

  return null;
}

function vimeoIdFromUrl(url: URL): string | null {
  const host = url.hostname.replace(/^www\./, "");
  if (host !== "vimeo.com" && host !== "player.vimeo.com") return null;
  const match = url.pathname.match(/(?:\/video)?\/(\d+)/);
  return match?.[1] ?? null;
}

/** Classifies a video URL as YouTube, Vimeo, or a direct file. */
export function parseVideoUrl(url: string): VideoEmbed | null {
  const trimmed = normalizeMediaUrl(url);
  if (!trimmed || !isHttpUrl(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);
    const youtubeId = youtubeIdFromUrl(parsed);
    if (youtubeId) {
      return {
        kind: "youtube",
        embedSrc: `https://www.youtube.com/embed/${youtubeId}`,
      };
    }
    const vimeoId = vimeoIdFromUrl(parsed);
    if (vimeoId) {
      return {
        kind: "vimeo",
        embedSrc: `https://player.vimeo.com/video/${vimeoId}`,
      };
    }
  } catch {
    return null;
  }

  return { kind: "file", src: trimmed };
}
