import { Extension, type AnyExtension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { blockcnStorage } from "@/editor-core/schema/blockcnNode";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Placeholder from "@tiptap/extension-placeholder";
import { NodeRange } from "@tiptap/extension-node-range";
import { SlashCommand } from "@/editor-core/slash/SlashCommand";
import { EditorLock } from "@/editor-core/lock/EditorLock";
import { OutlineRoleExtension } from "@/editor-core/outline/OutlineRole";
import {
  CORE_SLASH_CATEGORIES,
  mergeSlashCategories,
  type SlashCategory,
} from "@/editor-core/slash/items";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import { Markdown } from "@tiptap/markdown";
import { MarkdownPaste } from "@/editor-core/paste/markdownPaste";

/**
 * The core block-based document schema, expressed as a flat list of Tiptap
 * extensions. This file has zero React/DOM UI in it (aside from the node
 * views it wires up) so it can be unit-tested headlessly — see
 * editor-core/README.md.
 *
 * Only the basic nodes (paragraph, headings, lists, blockquote, code block,
 * divider) live here. Media, tables, Excalidraw, and Ask AI are optional
 * addons — see `createEditorExtensions` to compose their slash categories
 * in, and spread each addon's own `*Extensions` array alongside this one.
 *
 * DragHandle (React) registers its own plugin at runtime; NodeRange is
 * required so dragged block ranges can be selected/moved.
 */
/** The core code block opts out of the text toolbar without the toolbar naming it. */
const CoreKit = StarterKit.extend({
  addExtensions() {
    return (this.parent?.() ?? []).map((extension: AnyExtension) => {
      if (extension.name !== "codeBlock") return extension;
      return extension.extend({
        addStorage() {
          return {
            ...this.parent?.(),
            ...blockcnStorage({ hideTextToolbar: true }),
          };
        },
      });
    });
  },
});

const NativeSelectAll = Extension.create({
  name: "nativeSelectAll",
  priority: 1000,
  addKeyboardShortcuts() {
    return {
      "Mod-a": () => this.editor.commands.selectAll(),
    };
  },
});

function coreExtensions({ history = true }: { history?: boolean } = {}) {
  return [
    CoreKit.configure({
      heading: { levels: [1, 2, 3, 4] },
      link: { openOnClick: false, autolink: true },
      dropcursor: {
        color: "var(--primary)",
        width: 3,
        class: "notion-dropcursor",
      },
      ...(history ? {} : { undoRedo: false as const }),
    }),
    NativeSelectAll,
    EditorLock,
    OutlineRoleExtension,
    TextStyle,
    Color,
    Highlight.configure({
      multicolor: true,
    }),
    TextAlign.configure({
      types: ["heading", "paragraph"],
      defaultAlignment: "left",
    }),
    Markdown,
    MarkdownPaste,
    NodeRange,
    TaskList,
    TaskItem.configure({ nested: true }),
    Placeholder.configure({
      placeholder: ({ node }) =>
        node.type.name === "heading" ? "Heading" : 'Type "/" for commands…',
    }),
  ];
}

/** Core extensions with only the basic slash category — no addons composed in. */
export const editorExtensions = [
  ...coreExtensions(),
  SlashCommand.configure({ categories: CORE_SLASH_CATEGORIES }),
];

/**
 * Composable factory: pass each installed addon's `SlashCategory` (e.g.
 * `MEDIA_SLASH_CATEGORY`) so the slash menu shows their items alongside the
 * core "Basic" category. Spread the addon's own `*Extensions` array
 * alongside this one to register the underlying nodes/marks.
 */
export function createEditorExtensions({
  slashCategories = [],
  history = true,
}: {
  slashCategories?: SlashCategory[];
  /** Set to `false` when using the collaboration addon, which brings its own Yjs-aware undo/redo. */
  history?: boolean;
} = {}) {
  return [
    ...coreExtensions({ history }),
    SlashCommand.configure({
      categories: mergeSlashCategories([CORE_SLASH_CATEGORIES, slashCategories]),
    }),
  ];
}
