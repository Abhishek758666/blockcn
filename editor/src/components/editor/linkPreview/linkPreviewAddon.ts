import { createElement, type ReactNode } from "react";
import { defineAddon, type BlockcnAddon } from "../../../editor-core/addon";
import { createLinkPreviewExtensions, type LinkPreviewOptions } from "./linkPreview";
import { LinkPreviewMenu } from "./LinkPreviewMenu";
import { linkPreviewSerializers } from "./serialize";

export type { LinkPreviewOptions };

/** Paste menu for a lone URL. `fetchMetadata` is the app's unfurl function. */
export function linkPreview(options: LinkPreviewOptions = {}): BlockcnAddon<ReactNode> {
  return defineAddon<ReactNode>({
    id: "linkPreview",
    extensions: createLinkPreviewExtensions(options),
    chrome: createElement(LinkPreviewMenu),
    serializers: linkPreviewSerializers,
  });
}
