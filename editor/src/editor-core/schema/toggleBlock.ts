import { Node, mergeAttributes, type JSONContent } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    toggle: {
      insertToggle: () => ReturnType;
      setToggleOpen: (open: boolean) => ReturnType;
    };
  }
}

/**
 * Meta on a transaction: `{ pos, open }` or an array of those. Toggle views apply
 * it to their local open state, which an unchanged attribute wouldn't reach.
 * Find uses an array so a match inside nested toggles opens each one without
 * writing the document.
 */
export const TOGGLE_OPEN_META = "blockcnToggleOpen";

/**
 * A collapsible block. Clicking the chevron only changes this view's local
 * state (see ToggleView): no transaction, no undo step, nothing sent to
 * collaborators, and it works while the editor is locked. The `open`
 * attribute is the default for newly rendered toggles and for exports;
 * `setToggleOpen` edits it (an undoable document change).
 */
export const ToggleBlock = Node.create({
  name: "toggle",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      open: { default: true },
    };
  },

  parseHTML() {
    return [
      {
        tag: "div[data-toggle]",
        getAttrs: (element) => ({
          open: element instanceof HTMLElement ? element.getAttribute("data-open") !== "false" : true,
        }),
      },
      // `<details>` from Markdown, GitHub, or another editor: the summary becomes the title line.
      {
        tag: "details",
        getAttrs: (element) => ({ open: element instanceof HTMLElement ? element.hasAttribute("open") : true }),
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-toggle": "",
        "data-open": HTMLAttributes.open === false ? "false" : "true",
      }),
      0,
    ];
  },

  addCommands() {
    return {
      insertToggle:
        () =>
        ({ commands }) =>
          commands.insertContent(toggleContent()),
      setToggleOpen:
        (open) =>
        ({ tr, state, dispatch }) => {
          const { $from } = state.selection;
          for (let depth = $from.depth; depth > 0; depth -= 1) {
            if ($from.node(depth).type.name !== this.name) continue;
            const pos = $from.before(depth);
            if (dispatch) tr.setNodeAttribute(pos, "open", open).setMeta(TOGGLE_OPEN_META, { pos, open });
            return true;
          }
          const node = state.selection instanceof NodeSelection ? state.selection.node : null;
          if (node?.type.name !== this.name) return false;
          const pos = state.selection.from;
          if (dispatch) tr.setNodeAttribute(pos, "open", open).setMeta(TOGGLE_OPEN_META, { pos, open });
          return true;
        },
    };
  },

  renderMarkdown(node, helpers) {
    const open = node.attrs?.open !== false;
    // The first block is the title: it goes in <summary>, where a viewer shows it next to the arrow.
    const [title, ...rest] = node.content ?? [];
    const textTitle = title && (title.type === "paragraph" || title.type === "heading");
    const summary = textTitle ? helpers.renderChildren(title.content ?? [], "").replace(/\n+/g, " ").trim() : "";
    const body = helpers.renderChildren(textTitle ? rest : (node.content ?? []), "\n\n");
    // A heading title keeps its level in `data-heading`, which viewers ignore and import reads back.
    const level = title?.type === "heading" ? Number(title.attrs?.level) : NaN;
    const summaryTag = level >= 1 && level <= 6 ? `<summary data-heading="${level}">` : "<summary>";
    const parts = [`<details${open ? " open" : ""}>`, `${summaryTag}${summary}</summary>`];
    if (body.trim()) parts.push("", body, "");
    parts.push("</details>");
    return parts.join("\n");
  },
});

function toggleContent(inner?: JSONContent, open = true): JSONContent {
  return {
    type: "toggle",
    attrs: { open },
    content: inner ? [inner] : [{ type: "paragraph" }],
  };
}
