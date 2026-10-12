import type { Extensions, JSONContent } from "@tiptap/core";
import type { MarkdownManager } from "@tiptap/markdown";

let create: ((extensions: Extensions) => MarkdownManager) | null = null;
let pending: Promise<void> | null = null;

/** Loads `marked` the first time Markdown is parsed or serialized. */
export function loadMarkdownManager(): Promise<void> {
  pending ??= import("@tiptap/markdown").then((mod) => {
    create = (extensions) => new mod.MarkdownManager({ extensions });
  });
  return pending;
}

export function markdownManagerFor(extensions: Extensions): MarkdownManager | null {
  return create?.(extensions) ?? null;
}

export function parseMarkdown(extensions: Extensions, markdown: string): JSONContent | null {
  const json = create?.(extensions).parse(markdown);
  return json ?? null;
}
