import type { Extensions } from "@tiptap/core";
import { bindExportRegistry } from "../../../lib/export/registry";
import { Bookmark, LinkMention } from "./nodes";
import { LinkPreview, type LinkPreviewOptions } from "./prompt";
import { linkPreviewSerializers } from "./serialize";

export type { FetchMetadata, LinkMetadata } from "./metadata";
export { loneUrl } from "./metadata";
export { chooseLinkPreview, dismissLinkPreview, embeddable, linkPrompt, setLinkPrompt } from "./prompt";
export type { LinkPreviewChoice, LinkPreviewOptions } from "./prompt";
export { LinkPreviewMenu } from "./LinkPreviewMenu";

/** The paste menu's nodes and the extension that opens it. */
export function createLinkPreviewExtensions(options: LinkPreviewOptions = {}): Extensions {
  return [
    LinkMention,
    Bookmark,
    LinkPreview.configure(options),
    bindExportRegistry("linkPreview", { serializers: linkPreviewSerializers }),
  ];
}
