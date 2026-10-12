import { Extension } from "@tiptap/core";
import Suggestion, { type SuggestionOptions } from "@tiptap/suggestion";
import { ReactRenderer } from "@tiptap/react";
import { positionPopup as position, setPopupAria } from "../popup";
import { SlashMenu, type SlashMenuHandle } from "../../components/editor/SlashMenu";
import {
  availableSlashCategories,
  filterSlashItems,
  localizeSlashCategories,
  type SlashCategory,
} from "./items";
import { getMessages } from "../i18n/I18n";
import { editorDirection } from "../direction";

export interface SlashCommandOptions {
  categories: SlashCategory[];
  suggestion: Omit<SuggestionOptions, "editor" | "items" | "render">;
}

/**
 * Wraps @tiptap/suggestion to detect a leading "/" and render the SlashMenu
 * React popup at the caret position, positioned with floating-ui.
 */
export const SlashCommand = Extension.create<SlashCommandOptions>({
  name: "slashCommand",

  addOptions() {
    return {
      categories: [],
      suggestion: {
        char: "/",
        startOfLine: false,
        command: ({ editor, range, props }) => {
          props.command(editor, range);
        },
      },
    };
  },

  addProseMirrorPlugins() {
    const editor = this.editor;
    // Localized on each use, so messages set by Editor.Root apply; filtered by what applies at the caret.
    const categories = () =>
      availableSlashCategories(localizeSlashCategories(this.options.categories, getMessages(editor)), editor);

    return [
      Suggestion({
        editor: this.editor,
        ...this.options.suggestion,
        items: ({ query }: { query: string }) =>
          filterSlashItems(categories(), query),
        render: () => {
          let component: ReactRenderer<SlashMenuHandle>;
          let anchor: HTMLElement | null = null;

          return {
            onStart: (props) => {
              anchor = document.createElement("div");
              anchor.style.position = "absolute";
              anchor.style.zIndex = "50";
              // Outside the editor, so give it the editor's direction (floating-ui's "start" follows it).
              anchor.dir = editorDirection(props.editor);
              document.body.appendChild(anchor);

              component = new ReactRenderer(SlashMenu, {
                editor: props.editor,
                props: {
                  categories: categories(),
                  noResults: getMessages(editor).slash.noResults,
                  listLabel: getMessages(editor).slash.listLabel,
                  editor,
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
                categories: categories(),
                noResults: getMessages(editor).slash.noResults,
                listLabel: getMessages(editor).slash.listLabel,
                items: props.items,
                command: (item: (typeof props.items)[number]) =>
                  props.command(item),
              });
              const rect = props.clientRect?.();
              if (rect && anchor) position(anchor, rect);
            },
            onKeyDown: (props) => {
              if (props.event.key === "Escape") {
                setPopupAria(editor, null);
                anchor?.remove();
                return true;
              }
              return component.ref?.onKeyDown(props.event) ?? false;
            },
            onExit: () => {
              setPopupAria(editor, null);
              anchor?.remove();
              component.destroy();
            },
          };
        },
      }),
    ];
  },
});

