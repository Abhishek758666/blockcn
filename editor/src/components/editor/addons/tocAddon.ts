import type { ReactNode } from "react";
import { defineAddon, type BlockcnAddon } from "../../../editor-core/addon";
import { createTocExtensions, TOC_SLASH_CATEGORY, type TocOptions } from "./toc";
import { tocSerializersFor } from "./tocSerialize";

export type { TocOptions };

/** Table-of-contents block. */
export function toc(options?: TocOptions): BlockcnAddon<ReactNode> {
  return defineAddon<ReactNode>({
    id: "toc",
    extensions: createTocExtensions(options),
    slash: TOC_SLASH_CATEGORY,
    serializers: tocSerializersFor(options?.levels),
  });
}
