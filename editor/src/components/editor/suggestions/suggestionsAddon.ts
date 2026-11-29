import { createElement, type ReactNode } from "react";
import { defineAddon, type BlockcnAddon } from "../../../editor-core/addon";
import { SuggestionModeToggle } from "./SuggestionModeToggle";
import { createSuggestionExtensions, type SuggestionsOptions } from "./suggestionExtension";

export interface SuggestionsAddonOptions extends SuggestionsOptions {
  /**
   * Mount the mode toggle as add-on chrome (inside `Editor.Chrome`, which
   * hides while read-only). Pass `false` and render `<SuggestionModeToggle />`
   * yourself to keep it available while viewing.
   */
  chrome?: boolean;
}

/** Suggesting mode: tracked insertions and deletions, accept or reject. */
export function suggestions(options: SuggestionsAddonOptions): BlockcnAddon<ReactNode> {
  const { chrome = true, ...rest } = options;
  return defineAddon<ReactNode>({
    id: "suggestions",
    extensions: createSuggestionExtensions(rest),
    chrome: chrome ? createElement(SuggestionModeToggle) : undefined,
  });
}
