import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { NodeViewContent, NodeViewWrapper, useEditorState, type ReactNodeViewProps } from "@tiptap/react";
import { useMessages } from "../../../components/editor/messagesContext";
import { format } from "../../../editor-core/i18n/messages";
import { footnoteNumber } from "./numbering";

function findNode(doc: PMNode, type: string, id: string): number {
  let found = -1;
  doc.descendants((node, pos) => {
    if (found >= 0) return false;
    if (node.type.name === type && String(node.attrs.id ?? "") === id) found = pos;
    return found < 0;
  });
  return found;
}

export function jumpToFootnote(editor: Editor, id: string) {
  const pos = findNode(editor.state.doc, "footnote", id);
  if (pos < 0) return;
  editor.chain().focus().setTextSelection(pos + 2).scrollIntoView().run();
}

export function jumpToReference(editor: Editor, id: string) {
  const pos = findNode(editor.state.doc, "footnoteReference", id);
  if (pos < 0) return;
  editor.chain().focus().setTextSelection(pos + 1).scrollIntoView().run();
}

const buttonClass =
  "rounded-sm px-0.5 text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function FootnoteReferenceView({ editor, node }: ReactNodeViewProps) {
  const id = String(node.attrs.id ?? "");
  const messages = useMessages(editor);
  const n = useEditorState({
    editor,
    selector: ({ editor: current }) => footnoteNumber(current.state.doc, id),
  });
  return (
    // The renderer's own <sup> raises the number; a second sup here would raise it twice.
    <NodeViewWrapper as="span" className="footnote-ref inline-block text-xs leading-none">
      <button
        type="button"
        className={`${buttonClass} inline-block min-h-4 min-w-4`}
        aria-label={format(messages.footnotes.note, { n })}
        onClick={() => jumpToFootnote(editor, id)}
      >
        {n}
      </button>
    </NodeViewWrapper>
  );
}

export function FootnoteView({ editor, node }: ReactNodeViewProps) {
  const id = String(node.attrs.id ?? "");
  const messages = useMessages(editor);
  const n = useEditorState({
    editor,
    selector: ({ editor: current }) => footnoteNumber(current.state.doc, id),
  });
  return (
    <NodeViewWrapper className="mt-4 border-t border-border pt-2 text-sm" data-footnote={id}>
      <button
        type="button"
        className={buttonClass}
        aria-label={messages.footnotes.back}
        onClick={() => jumpToReference(editor, id)}
      >
        {n}
      </button>
      <NodeViewContent className="ps-2" />
    </NodeViewWrapper>
  );
}
