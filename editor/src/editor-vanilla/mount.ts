import { Editor, type Content, type JSONContent } from "@tiptap/core";
import type { Transaction } from "@tiptap/pm/state";
import { isLocalDocChange } from "../editor-core/changeMeta";
import { editorDirection } from "../editor-core/direction";
import { getMessages } from "../editor-core/i18n/I18n";
import type { PartialMessages } from "../editor-core/i18n/messages";
import { createEditorExtensions } from "../editor-core/schema/extensions";
import "./vanilla.css";

export interface MountBlockcnEditorOptions {
  content?: Content;
  messages?: PartialMessages;
  /** Defaults to true. */
  editable?: boolean;
  /** Called after a local document change. */
  onChange?: (json: JSONContent, editor: Editor) => void;
}

export interface MountedEditor {
  editor: Editor;
  destroy: () => void;
}

const currentMount = new WeakMap<HTMLElement, object>();

interface ToolbarButton {
  label: string;
  run: () => void;
  pressed: () => boolean;
  enabled: () => boolean;
}

/**
 * Mounts the core editor into `element` with a plain DOM toolbar and slash menu.
 * No React. Call `destroy` to remove it.
 */
export function mountBlockcnEditor(element: HTMLElement, options: MountBlockcnEditorOptions = {}): MountedEditor {
  const token = {};
  currentMount.set(element, token);
  element.classList.add("blockcn-vanilla");
  const toolbar = document.createElement("div");
  toolbar.className = "blockcn-vanilla-toolbar";
  toolbar.setAttribute("role", "toolbar");
  const surface = document.createElement("div");
  surface.className = "blockcn-vanilla-surface";
  element.replaceChildren(toolbar, surface);

  const editor = new Editor({
    element: surface,
    extensions: createEditorExtensions({ messages: options.messages }),
    content: options.content ?? "<p></p>",
    editable: options.editable !== false,
  });
  const messages = getMessages(editor);
  toolbar.setAttribute("aria-label", messages.toolbar.label);
  editor.view.dom.setAttribute("aria-label", messages.editor.label);

  const buttons: ToolbarButton[] = [
    {
      label: messages.toolbar.bold,
      run: () => editor.chain().focus().toggleBold().run(),
      pressed: () => editor.isActive("bold"),
      enabled: () => editor.isEditable,
    },
    {
      label: messages.toolbar.italic,
      run: () => editor.chain().focus().toggleItalic().run(),
      pressed: () => editor.isActive("italic"),
      enabled: () => editor.isEditable,
    },
    {
      label: messages.slash.items.heading1?.label ?? "Heading 1",
      run: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
      pressed: () => editor.isActive("heading", { level: 1 }),
      enabled: () => editor.isEditable,
    },
    {
      label: messages.slash.items.bulletList?.label ?? "Bullet list",
      run: () => editor.chain().focus().toggleBulletList().run(),
      pressed: () => editor.isActive("bulletList"),
      enabled: () => editor.isEditable,
    },
    {
      label: messages.slash.items.blockquote?.label ?? "Quote",
      run: () => editor.chain().focus().toggleBlockquote().run(),
      pressed: () => editor.isActive("blockquote"),
      enabled: () => editor.isEditable,
    },
  ];

  const nodes = buttons.map((spec, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "blockcn-vanilla-button";
    button.textContent = spec.label;
    button.tabIndex = index === 0 ? 0 : -1;
    button.addEventListener("click", () => {
      if (!spec.enabled()) return;
      spec.run();
    });
    toolbar.appendChild(button);
    return button;
  });

  const focusAt = (index: number) => {
    const next = (index + nodes.length) % nodes.length;
    nodes.forEach((button, buttonIndex) => {
      button.tabIndex = buttonIndex === next ? 0 : -1;
    });
    nodes[next]?.focus();
  };

  nodes.forEach((button, index) => {
    button.addEventListener("keydown", (event) => {
      const forward = editorDirection(editor) === "rtl" ? "ArrowLeft" : "ArrowRight";
      const back = editorDirection(editor) === "rtl" ? "ArrowRight" : "ArrowLeft";
      if (event.key === forward || event.key === "ArrowDown") {
        event.preventDefault();
        focusAt(index + 1);
      } else if (event.key === back || event.key === "ArrowUp") {
        event.preventDefault();
        focusAt(index - 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        focusAt(0);
      } else if (event.key === "End") {
        event.preventDefault();
        focusAt(nodes.length - 1);
      }
    });
  });

  const refresh = () => {
    nodes.forEach((button, index) => {
      button.setAttribute("aria-pressed", buttons[index].pressed() ? "true" : "false");
      button.disabled = !buttons[index].enabled();
    });
  };
  const onTransaction = ({
    transaction,
    appendedTransactions,
  }: {
    transaction: Transaction;
    appendedTransactions?: Transaction[];
  }) => {
    refresh();
    if (isLocalDocChange(transaction, appendedTransactions)) options.onChange?.(editor.getJSON(), editor);
  };
  editor.on("transaction", onTransaction);
  editor.on("update", refresh);
  refresh();

  return {
    editor,
    destroy() {
      editor.off("transaction", onTransaction);
      editor.off("update", refresh);
      editor.destroy();
      if (currentMount.get(element) !== token) return;
      currentMount.delete(element);
      element.replaceChildren();
      element.classList.remove("blockcn-vanilla");
    },
  };
}
