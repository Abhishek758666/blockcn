import { createElement, type ReactNode } from "react";
import { defineAddon, type BlockcnAddon } from "../../editor-core/addon";
import { createMediaExtensions, type MediaExtensionsOptions } from "./mediaExtensions";
import { mediaSerializers } from "./mediaSerialize";
import { MEDIA_SLASH_CATEGORY } from "./mediaSlashItems";
import { MediaToolbars } from "./MediaToolbars";

export type { MediaExtensionsOptions };

/** Image, video, audio, file, and link blocks with their toolbars. */
export function media(options?: MediaExtensionsOptions): BlockcnAddon<ReactNode> {
  return defineAddon<ReactNode>({
    id: "media",
    extensions: createMediaExtensions(options),
    slash: MEDIA_SLASH_CATEGORY,
    chrome: createElement(MediaToolbars),
    serializers: mediaSerializers,
  });
}
