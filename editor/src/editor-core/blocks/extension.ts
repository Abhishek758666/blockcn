import { Extension } from "@tiptap/core";
import { createBlockApi } from "./api";

declare module "@tiptap/core" {
  interface Editor {
    blocks: ReturnType<typeof createBlockApi>;
  }
}

/** Installs `editor.blocks` before the editor finishes constructing. */
export const BlockApiExtension = Extension.create({
  name: "blockcnBlocks",
  onBeforeCreate() {
    this.editor.blocks = createBlockApi(this.editor);
  },
});
