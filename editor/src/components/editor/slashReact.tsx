import { ReactRenderer } from "@tiptap/react";
import type { SlashMenuRenderer } from "../../editor-core/slash/slashView";
import { SlashMenu, type SlashMenuHandle } from "./SlashMenu";

/** The React slash popup. Passed into `createEditorExtensions({ slashRender })`. */
export const reactSlashMenu: SlashMenuRenderer = (props, anchor) => {
  const component = new ReactRenderer(SlashMenu, {
    editor: props.editor,
    props: props as never,
  });
  anchor.appendChild(component.element);
  return {
    update(next) {
      component.updateProps(next as never);
    },
    onKeyDown(event) {
      return (component.ref as SlashMenuHandle | null)?.onKeyDown(event) ?? false;
    },
    destroy() {
      component.destroy();
    },
  };
};
