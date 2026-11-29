import type { ReactNode } from "react";
import { defineAddon, type BlockcnAddon } from "../../../editor-core/addon";
import { createPageExtensions, PAGE_SLASH_CATEGORY, warnMissingFetchPages, type PagesOptions } from "./pages";
import { pageSerializers } from "./serialize";

export type { PagesOptions };

/**
 * Links to other pages. The app owns the page tree and routing.
 * Pass `slash: false` to leave the slash menu unchanged. `[[` still opens the list.
 */
export function pages(options: PagesOptions & { slash?: boolean }): BlockcnAddon<ReactNode> {
  const { slash = true, ...rest } = options;
  warnMissingFetchPages(rest.fetchPages);
  return defineAddon<ReactNode>({
    id: "pages",
    extensions: createPageExtensions(rest),
    slash: slash ? PAGE_SLASH_CATEGORY : undefined,
    serializers: pageSerializers,
  });
}
