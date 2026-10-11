export type VideoEmbed =
  | { kind: "youtube"; embedSrc: string }
  | { kind: "vimeo"; embedSrc: string }
  | { kind: "file"; src: string };

export type MediaKind = "image" | "video" | "audio" | "file" | "link";

export type MediaUrlResult =
  | { ok: true; url: string }
  | { ok: false; error: string };

const IMAGE_EXT = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "svg",
  "avif",
  "bmp",
  "ico",
  "jfif",
]);

const VIDEO_EXT = new Set(["mp4", "webm", "ogg", "ogv", "mov", "m4v", "mkv"]);

const AUDIO_EXT = new Set([
  "mp3",
  "wav",
  "ogg",
  "m4a",
  "aac",
  "flac",
  "opus",
  "weba",
  "oga",
]);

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

function pathExtension(url: string): string | null {
  try {
    const path = new URL(normalizeMediaUrl(url)).pathname;
    const match = path.match(/\.([a-z0-9]+)$/i);
    return match ? match[1].toLowerCase() : null;
  } catch {
    return null;
  }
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
  // Object URLs from the upload fallback have no extension to sniff.
  if (trimmed.startsWith("blob:")) return { kind: "file", src: trimmed };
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

  const ext = pathExtension(trimmed);
  if (ext && VIDEO_EXT.has(ext)) return { kind: "file", src: trimmed };
  return null;
}

/** Returns a normalized URL or a type-specific error for a pasted media URL. */
export function validateMediaUrl(kind: MediaKind, value: string): MediaUrlResult {
  const trimmed = value.trim();
  if (!trimmed) return { ok: false, error: "Paste a URL to continue." };

  const url = normalizeMediaUrl(trimmed);
  if (!isHttpUrl(url)) {
    return { ok: false, error: "Enter a valid URL (https://…)." };
  }

  const ext = pathExtension(url);

  switch (kind) {
    case "image":
      if (ext && !IMAGE_EXT.has(ext)) {
        return { ok: false, error: "This URL doesn’t look like an image." };
      }
      return { ok: true, url };
    case "video":
      if (!parseVideoUrl(url)) {
        return {
          ok: false,
          error: "Use a YouTube, Vimeo, or video file URL.",
        };
      }
      return { ok: true, url };
    case "audio":
      if (ext && !AUDIO_EXT.has(ext)) {
        return { ok: false, error: "This URL doesn’t look like an audio file." };
      }
      if (!ext) {
        return { ok: false, error: "This URL doesn’t look like an audio file." };
      }
      return { ok: true, url };
    case "file":
    case "link":
      return { ok: true, url };
  }
}
