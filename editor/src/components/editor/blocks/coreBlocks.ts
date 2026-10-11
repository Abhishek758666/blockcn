import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { common, createLowlight } from "lowlight";
import { CalloutView } from "@/components/editor/blocks/CalloutView";
import { CodeBlockView } from "@/components/editor/blocks/CodeBlockView";
import { ToggleView } from "@/components/editor/blocks/ToggleView";
import { blockcnStorage } from "@/editor-core/schema/blockcnNode";
import { Callout } from "@/editor-core/schema/callout";
import { ToggleBlock } from "@/editor-core/schema/toggleBlock";

const lowlight = createLowlight(common);

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    codeBlockLanguage: {
      setCodeBlockLanguage: (language: string | null) => ReturnType;
    };
  }
}

export const codeBlockExtension = CodeBlockLowlight.extend({
  addStorage() {
    return {
      ...this.parent?.(),
      ...blockcnStorage({ hideTextToolbar: true }),
    };
  },

  addCommands() {
    return {
      ...this.parent?.(),
      setCodeBlockLanguage:
        (language) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, { language }),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockView);
  },
}).configure({ lowlight });

export const calloutExtension = Callout.extend({
  addNodeView() {
    return ReactNodeViewRenderer(CalloutView);
  },
});

export const toggleExtension = ToggleBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(ToggleView);
  },
});
