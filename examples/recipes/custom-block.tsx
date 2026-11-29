import type { ReactNode } from "react";
import { createBlockcnEditor, defineAddon } from "@/components/editor/preset";
import { defineBlockcnNode } from "@/editor-core/schema/blockcnNode";

export const Note = defineBlockcnNode({
  name: "note",
  group: "block",
  content: "block+",
  defining: true,
  blockcn: { hideTextToolbar: true },
  parseHTML: () => [{ tag: "aside[data-note]" }],
  renderHTML: () => ["aside", { "data-note": "" }, 0],
});

export const note = defineAddon<ReactNode>({
  id: "note",
  extensions: [Note],
  serializers: {
    note: { html: (node, ctx) => `<aside>${ctx.renderBlocks(node.content)}</aside>` },
  },
});

export const kit = createBlockcnEditor({ addons: [note] });
