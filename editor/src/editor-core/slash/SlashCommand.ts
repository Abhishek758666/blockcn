import { Extension } from "@tiptap/core";
import Suggestion, { type SuggestionOptions } from "@tiptap/suggestion";
import { ReactRenderer } from "@tiptap/react";
import { computePosition, flip, offset, shift } from "@floating-ui/dom";
import { SlashMenu, type SlashMenuHandle } from "@/components/editor/SlashMenu";
import { filterSlashItems } from "@/editor-core/slash/items";

export interface SlashCommandOptions {
  suggestion: Omit<SuggestionOptions, "editor">;
}

/**
 * Wraps @tiptap/suggestion to detect a leading "/" and render the SlashMenu
 * React popup at the caret position, positioned with floating-ui.
 */
export const SlashCommand = Extension.create<SlashCommandOptions>({
  name: "slashCommand",

  addOptions() {
    return {
      suggestion: {
        char: "/",
        startOfLine: false,
        items: ({ query }: { query: string }) => filterSlashItems(query),
        command: ({ editor, range, props }) => {
          props.command(editor, range);
        },
        render: () => {
          let component: ReactRenderer<SlashMenuHandle>;
          let anchor: HTMLElement | null = null;

          return {
            onStart: (props) => {
              anchor = document.createElement("div");
              anchor.style.position = "absolute";
              anchor.style.zIndex = "50";
              document.body.appendChild(anchor);

              component = new ReactRenderer(SlashMenu, {
                editor: props.editor,
                props: {
                  items: props.items,
                  command: (item: (typeof props.items)[number]) =>
                    props.command(item),
                },
              });
              anchor.appendChild(component.element);

              const rect = props.clientRect?.();
              if (rect) position(anchor, rect);
            },
            onUpdate: (props) => {
              component.updateProps({
                items: props.items,
                command: (item: (typeof props.items)[number]) =>
                  props.command(item),
              });
              const rect = props.clientRect?.();
              if (rect && anchor) position(anchor, rect);
            },
            onKeyDown: (props) => {
              if (props.event.key === "Escape") {
                anchor?.remove();
                return true;
              }
              return component.ref?.onKeyDown(props.event) ?? false;
            },
            onExit: () => {
              anchor?.remove();
              component.destroy();
            },
          };
        },
      } as Omit<SuggestionOptions, "editor">,
    };
  },

  addProseMirrorPlugins() {
    return [
      Suggestion({
        editor: this.editor,
        ...this.options.suggestion,
      }),
    ];
  },
});

function position(anchor: HTMLElement, rect: DOMRect) {
  const virtualEl = {
    getBoundingClientRect: () => rect,
  };
  computePosition(virtualEl, anchor, {
    placement: "bottom-start",
    middleware: [offset(6), flip(), shift({ padding: 8 })],
  }).then(({ x, y }) => {
    Object.assign(anchor.style, { left: `${x}px`, top: `${y}px` });
  });
}
