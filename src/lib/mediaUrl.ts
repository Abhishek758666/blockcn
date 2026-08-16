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

const SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;
const VIDEO_FILE_EXT_RE = /\.(?:mp4|webm|ogg|ogv|mov|m4v)$/i;
const YOUTUBE_HOSTS = new Set([
  "youtu.be",
  "youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
]);
const VIMEO_HOSTS = new Set(["vimeo.com", "player.vimeo.com"]);

function hostnameOf(url: URL): string {
  return url.hostname.replace(/^www\./, "");
}

/** Adds https:// when a pasted URL is missing a protocol. */
export function normalizeMediaUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  if (SCHEME_RE.test(trimmed)) return trimmed;
  if (trimmed.includes(".") && !trimmed.includes(" ")) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

/**
 * Normalizes a text-link href: prefix bare hosts with https://, but keep
 * mailto/tel/other schemes and relative/hash/protocol-relative paths as-is.
 */
export function normalizeLinkHref(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  if (SCHEME_RE.test(trimmed)) return trimmed;
  if (/^(?:\/\/|[./?#])/.test(trimmed)) return trimmed;
  if (trimmed.includes(".") && !trimmed.includes(" ")) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

function youtubeIdFromUrl(url: URL): string | null {
  const host = hostnameOf(url);

  if (host === "youtu.be") {
    return url.pathname.split("/").filter(Boolean)[0] ?? null;
  }

  if (YOUTUBE_HOSTS.has(host)) {
    if (url.pathname === "/watch") return url.searchParams.get("v");
    const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/);
    return match?.[1] ?? null;
  }

  return null;
}

function vimeoIdFromUrl(url: URL): string | null {
  if (!VIMEO_HOSTS.has(hostnameOf(url))) return null;
  const match = url.pathname.match(/(?:\/video)?\/(\d+)/);
  return match?.[1] ?? null;
}

function isDirectVideoFile(url: URL): boolean {
  const last = url.pathname.split("/").filter(Boolean).pop() ?? "";
  return VIDEO_FILE_EXT_RE.test(last);
}

/** Classifies a video URL as YouTube, Vimeo, or a direct file. */
export function parseVideoUrl(url: string): VideoEmbed | null {
  const trimmed = normalizeMediaUrl(url);
  if (!trimmed || !isHttpUrl(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);
    const host = hostnameOf(parsed);

    if (YOUTUBE_HOSTS.has(host)) {
      const youtubeId = youtubeIdFromUrl(parsed);
      if (!youtubeId) return null;
      return {
        kind: "youtube",
        embedSrc: `https://www.youtube.com/embed/${youtubeId}`,
      };
    }

    if (VIMEO_HOSTS.has(host)) {
      const vimeoId = vimeoIdFromUrl(parsed);
      if (!vimeoId) return null;
      return {
        kind: "vimeo",
        embedSrc: `https://player.vimeo.com/video/${vimeoId}`,
      };
    }

    if (isDirectVideoFile(parsed)) {
      return { kind: "file", src: trimmed };
    }
  } catch {
    return null;
  }

  return null;
}
