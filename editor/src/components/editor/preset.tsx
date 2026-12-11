import { Fragment, type ReactNode } from "react";
import {
  createBlockcnEditor as assembleEditor,
  defineAddon,
  type BlockcnAddon,
  type CreateBlockcnEditorOptions,
} from "../../editor-core/addon";
import { EmojiPicker, type EmojiOptions } from "../../lib/emoji";
import { calloutExtension, codeBlockExtension, toggleExtension } from "./blocks/coreBlocks";
import { reactSlashMenu } from "./slashReact";

export { defineAddon, type BlockcnAddon, type EmojiOptions };

/**
 * Core blocks (text, headings, lists, quotes, code, callout, toggle) with the
 * React slash menu and node views, plus the add-ons you pass. Each add-on comes
 * from its own registry item, e.g. `table()` from `table-toolbar`
 * (`components/editor/tableAddon`) or `suggestions()` from `suggestions`.
 */
export function createBlockcnEditor(options: CreateBlockcnEditorOptions<ReactNode> = {}) {
  return assembleEditor<ReactNode>({
    slashRender: reactSlashMenu,
    blockViews: {
      codeBlock: codeBlockExtension,
      callout: calloutExtension,
      toggle: toggleExtension,
    },
    // A key per add-on, so rendering `{kit.chrome}` (an array) does not warn.
    keyChrome: (chrome, id) => <Fragment key={id}>{chrome}</Fragment>,
    ...options,
  });
}

/** Custom emoji data and whether the picker remembers recent picks. */
export function emoji(options: EmojiOptions = {}): BlockcnAddon<ReactNode> {
  return defineAddon<ReactNode>({
    id: "emoji",
    extensions: [EmojiPicker.configure(options)],
  });
}
