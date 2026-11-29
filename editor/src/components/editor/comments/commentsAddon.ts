import { createElement, type ReactNode } from "react";
import { defineAddon, type BlockcnAddon } from "../../../editor-core/addon";
import { createCommentExtensions } from "./comments";
import type { CommentsOptions } from "./commentExtension";
import { CommentsLayer } from "./CommentsLayer";

export interface CommentsAddonOptions extends CommentsOptions {
  /**
   * Mount the composer and thread popover as add-on chrome (inside
   * `Editor.Chrome`, which hides while read-only). Pass `false` and render
   * `<CommentsLayer />` yourself to show threads to read-only viewers.
   */
  chrome?: boolean;
}

/** Comment threads anchored to text, with the composer and thread popover. */
export function comments(options: CommentsAddonOptions): BlockcnAddon<ReactNode> {
  const { chrome = true, ...rest } = options;
  return defineAddon<ReactNode>({
    id: "comments",
    extensions: createCommentExtensions(rest),
    chrome: chrome ? createElement(CommentsLayer) : undefined,
  });
}
