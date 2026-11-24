/** Line numbers named by a code block's `highlightLines` attr, such as "2,4-6". */
export function parseHighlightLines(spec: string | null | undefined, count: number): Set<number> {
  const lines = new Set<number>();
  if (!spec) return lines;
  for (const part of spec.split(",")) {
    const piece = part.trim();
    const range = /^(\d+)\s*-\s*(\d+)$/.exec(piece);
    if (range) {
      const from = Math.min(Number(range[1]), Number(range[2]));
      const to = Math.max(Number(range[1]), Number(range[2]));
      for (let line = from; line <= to; line += 1) {
        if (line >= 1 && line <= count) lines.add(line);
      }
      continue;
    }
    if (/^\d+$/.test(piece)) {
      const line = Number(piece);
      if (line >= 1 && line <= count) lines.add(line);
    }
  }
  return lines;
}

/** Drops characters that would close the fence or inject a line into the code body. */
function fenceField(value: string): string {
  return value.replace(/[`\r\n]/g, "");
}

/** The info string after a Markdown fence: language, title, and highlighted lines. */
export function codeFenceInfo(language: string, filename: string | null, highlight: string | null): string {
  const title = filename ? ` title="${fenceField(filename).replace(/"/g, "")}"` : "";
  // Digits, commas, hyphens, and spaces only. Anything else (a backtick, a
  // newline) would close the fence or inject a line into the code body.
  const safeHighlight = highlight?.replace(/[^0-9,\- ]/g, "") ?? "";
  const marks = safeHighlight.trim() ? ` {${safeHighlight.replace(/\s+/g, "")}}` : "";
  return `${fenceField(language)}${title}${marks}`;
}

export function cleanFilename(value: string): string | null {
  const cleaned = value.replace(/["\n\r]/g, "").trim();
  return cleaned || null;
}

export function cleanHighlight(value: string): string | null {
  const cleaned = value.trim();
  if (!cleaned || !/^[\d,\s-]+$/.test(cleaned)) return null;
  return cleaned;
}
