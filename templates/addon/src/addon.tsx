import type { ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import { Megaphone } from "@/components/editor/icons";
import { FormattingToolbar } from "@/components/editor/FormattingToolbar";
import { useEditorContext } from "@/components/editor/editorContext";
import { createBlockcnEditor, defineAddon } from "@/components/editor/preset";
import { SLASH_CATEGORY_ADVANCED, SLASH_CATEGORY_ORDER, type SlashCategory } from "@/editor-core/slash/items";
import { Banner } from "./node";

const BANNER_CATEGORY = "banner";

function insertBanner(editor: Editor, range?: { from: number; to: number }) {
  const chain = editor.chain().focus();
  if (range) chain.deleteRange(range);
  chain.insertContent({ type: "banner", content: [{ type: "paragraph" }] }).run();
}

/** One slash category. Its id is new, so it does not merge into Advanced. */
export const bannerSlash: SlashCategory = {
  id: BANNER_CATEGORY,
  title: "Banner",
  order: SLASH_CATEGORY_ORDER[SLASH_CATEGORY_ADVANCED] + 1,
  items: [
    {
      id: "banner",
      type: "banner",
      label: "Banner",
      description: "A highlighted block",
      keywords: ["banner", "callout", "highlight"],
      icon: Megaphone,
      category: BANNER_CATEGORY,
      command: (editor, range) => insertBanner(editor, range),
    },
  ],
};

/** Place this inside `FormattingToolbar` so arrow keys reach it. */
export function BannerButton() {
  const editor = useEditorContext();
  return <FormattingToolbar.Button icon={Megaphone} label="Banner" onClick={() => insertBanner(editor)} />;
}

export const banner = defineAddon<ReactNode>({
  id: "banner",
  extensions: [Banner],
  slash: bannerSlash,
  serializers: {
    banner: {
      html: (node, ctx) => `<aside data-banner="">${ctx.renderBlocks(node.content)}</aside>`,
    },
  },
});

export const kit = createBlockcnEditor({ addons: [banner] });
