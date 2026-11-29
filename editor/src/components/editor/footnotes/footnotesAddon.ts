import type { ReactNode } from "react";
import { defineAddon, type BlockcnAddon } from "../../../editor-core/addon";
import { createFootnoteExtensions, FOOTNOTE_SLASH_CATEGORY, type FootnoteOptions } from "./footnotes";
import { footnoteSerializers } from "./serialize";

export type { FootnoteOptions };

/**
 * Footnote references and a list at the end of the document.
 * Pass `slash: false` to leave the slash menu unchanged.
 */
export function footnotes(options: FootnoteOptions & { slash?: boolean } = {}): BlockcnAddon<ReactNode> {
  const { slash = true, ...rest } = options;
  return defineAddon<ReactNode>({
    id: "footnotes",
    extensions: createFootnoteExtensions(rest),
    slash: slash ? FOOTNOTE_SLASH_CATEGORY : undefined,
    serializers: footnoteSerializers,
  });
}
