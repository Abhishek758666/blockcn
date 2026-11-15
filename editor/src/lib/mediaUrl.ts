import type { JSONContent } from "@tiptap/core";

export type VideoEmbed =
  | { kind: "youtube"; embedSrc: string }
  | { kind: "vimeo"; embedSrc: string }
  | { kind: "file"; src: string };

export type MediaKind = "image" | "video" | "audio" | "file" | "link";

/** Matches the keys of `messages.media.url`. */
export type MediaUrlErrorCode = "empty" | "invalid" | "notImage" | "notVideo" | "notAudio";

export type MediaUrlResult =
  | { ok: true; url: string }
  | { ok: false; error: string; code: MediaUrlErrorCode };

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

function isHttpUrl(value: string): boolean {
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
function normalizeMediaUrl(value: string): string {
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

const SAFE_SCHEMES = new Set(["http", "https", "mailto", "tel"]);
const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpeg|gif|webp)[;,]/i;
const NAMED_ENTITIES: Record<string, string> = {
  colon: ":",
  tab: "\t",
  newline: "\n",
  amp: "&",
  lpar: "(",
  rpar: ")",
  sol: "/",
  period: ".",
};

/** Decodes the character references a browser or Markdown parser would decode in an href. */
function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);?/gi, (match, ref: string) => {
    if (ref[0] === "#") {
      const code = ref[1] === "x" || ref[1] === "X" ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10);
      return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    }
    return NAMED_ENTITIES[ref.toLowerCase()] ?? match;
  });
}

/**
 * Returns `url` when it is safe to put in an href or src: http(s), mailto,
 * tel, relative paths, #anchors, and data:image/(png|jpeg|gif|webp). Anything
 * else (javascript:, vbscript:, other data:, blob:, …) returns null. The scheme
 * check runs on the entity-decoded value with whitespace and control
 * characters removed, as browsers ignore those inside a scheme.
 */
export function safeUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  // eslint-disable-next-line no-control-regex
  const probe = decodeEntities(trimmed).replace(/[\u0000- \u007f-\u009f]/g, "");
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(probe);
  if (!scheme) {
    // A colon before any / ? # still reads as a scheme to some parsers.
    return /^[^/?#]*:/.test(probe) ? null : trimmed;
  }
  const name = scheme[1].toLowerCase();
  if (SAFE_SCHEMES.has(name)) return trimmed;
  if (name === "data" && SAFE_DATA_IMAGE_RE.test(probe)) return trimmed;
  return null;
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
  if (!trimmed) return { ok: false, error: "Paste a URL to continue.", code: "empty" };

  const url = normalizeMediaUrl(trimmed);
  if (!isHttpUrl(url)) {
    return { ok: false, error: "Enter a valid URL (https://…).", code: "invalid" };
  }

  const ext = pathExtension(url);

  switch (kind) {
    case "image":
      if (ext && !IMAGE_EXT.has(ext)) {
        return { ok: false, error: "This URL doesn’t look like an image.", code: "notImage" };
      }
      return { ok: true, url };
    case "video":
      if (!parseVideoUrl(url)) {
        return {
          ok: false,
          error: "Use a YouTube, Vimeo, or video file URL.",
          code: "notVideo",
        };
      }
      return { ok: true, url };
    case "audio":
      if (ext && !AUDIO_EXT.has(ext)) {
        return { ok: false, error: "This URL doesn’t look like an audio file.", code: "notAudio" };
      }
      if (!ext) {
        return { ok: false, error: "This URL doesn’t look like an audio file.", code: "notAudio" };
      }
      return { ok: true, url };
    case "file":
    case "link":
      return { ok: true, url };
  }
}

/**
 * HTTPS URL whose host is the allowlist entry or a subdomain of one.
 * An empty allowlist embeds nothing.
 */
export function allowedEmbedSrc(url: string, allowlist: readonly string[]): string | null {
  const safe = safeUrl(url);
  if (!safe) return null;
  let host = "";
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== "https:") return null;
    host = parsed.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
  const permitted = allowlist.some((domain) => {
    const normalized = domain.replace(/^www\./, "").toLowerCase();
    return host === normalized || host.endsWith(`.${normalized}`);
  });
  return permitted ? safe : null;
}

/** Percent-encodes characters that would end a CommonMark destination early. */
export function markdownDestination(url: string): string {
  let out = "";
  for (const char of url) {
    const code = char.codePointAt(0) ?? 0;
    if (code <= 0x20 || "()[]<>\"\\`".includes(char)) out += encodeURIComponent(char);
    else out += char;
  }
  return out;
}

/** Escapes brackets and backslashes so they cannot close a link or image label. */
export function markdownLabel(label: string): string {
  return label.replace(/[\\[\]]/g, (char) => `\\${char}`);
}

/** Encodes link-mark destinations before Markdown export. */
export function encodeMarkdownLinks(node: JSONContent): JSONContent {
  const next: JSONContent = { ...node };
  if (node.marks?.some((mark) => mark.type === "link" && typeof mark.attrs?.href === "string")) {
    next.marks = node.marks.map((mark) => {
      const href = mark.attrs?.href;
      if (mark.type !== "link" || typeof href !== "string") return mark;
      return { ...mark, attrs: { ...mark.attrs, href: markdownDestination(href) } };
    });
  }
  if (node.content) next.content = node.content.map(encodeMarkdownLinks);
  return next;
}

/** True for a PDF upload or a URL/name that ends in `.pdf`. */
export function isPdfFile(name: string | null, mime: string | null, src: string | null): boolean {
  if (mime?.split(";")[0]?.trim().toLowerCase() === "application/pdf") return true;
  const file = (name || src || "").split(/[?#]/)[0]?.toLowerCase() ?? "";
  return file.endsWith(".pdf");
}
