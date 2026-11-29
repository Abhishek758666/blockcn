import { createElement, type ReactNode } from "react";
import { defineAddon, type BlockcnAddon } from "../../../editor-core/addon";
import { HistoryPanel } from "./HistoryPanel";
import { createVersionExtensions, type VersionsOptions } from "./versions";

export interface VersionsAddonOptions extends VersionsOptions {
  /**
   * Mount the history button as add-on chrome (inside `Editor.Chrome`, which
   * hides while read-only). Pass `false` and render `<HistoryPanel />`
   * yourself so viewers can still open history.
   */
  chrome?: boolean;
}

/** Version history: snapshots and the history panel. */
export function versions(options: VersionsAddonOptions): BlockcnAddon<ReactNode> {
  const { chrome = true, ...rest } = options;
  return defineAddon<ReactNode>({
    id: "versions",
    extensions: createVersionExtensions(rest),
    chrome: chrome ? createElement(HistoryPanel) : undefined,
  });
}
