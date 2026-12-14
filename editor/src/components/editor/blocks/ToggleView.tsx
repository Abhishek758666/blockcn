"use client";

import { useEffect, useId, useState } from "react";
import { useMessages } from "../../../components/editor/messagesContext";
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { ChevronRight } from "../icons";
import { TOGGLE_OPEN_META } from "../../../editor-core/schema/toggleBlock";

/**
 * Open/closed is local to this view: clicking never touches the document, so
 * it adds no undo step, isn't sent to collaborators, and works while the
 * editor is locked. ProseMirror keeps the view (and this state) across edits,
 * including collaborators' updates. The `open` attribute is only the starting
 * value; the view follows it when it changes, or when `setToggleOpen` targets
 * this toggle.
 */
export function ToggleView({ node, editor, getPos }: NodeViewProps) {
  const messages = useMessages(editor).toggle;
  const bodyId = useId();
  const defaultOpen = node.attrs.open !== false;
  const [open, setOpen] = useState(defaultOpen);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follows the node's open attribute when it changes (undo, collaboration)
    setOpen(defaultOpen);
  }, [defaultOpen]);

  useEffect(() => {
    const onTransaction = ({ transaction }: { transaction: { getMeta(key: string): unknown } }) => {
      const meta = transaction.getMeta(TOGGLE_OPEN_META) as
        | { pos: number; open: boolean }
        | { pos: number; open: boolean }[]
        | undefined;
      const events = Array.isArray(meta) ? meta : meta ? [meta] : [];
      for (const event of events) {
        if (event.pos === getPos()) setOpen(event.open);
      }
    };
    editor.on("transaction", onTransaction);
    return () => {
      editor.off("transaction", onTransaction);
    };
  }, [editor, getPos]);

  return (
    <NodeViewWrapper className="toggle" data-toggle="" data-open={open ? "true" : "false"}>
      <button
        type="button"
        className="toggle-chevron"
        contentEditable={false}
        aria-expanded={open}
        aria-controls={bodyId}
        aria-label={open ? messages.collapse : messages.expand}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setOpen((current) => !current)}
      >
        <ChevronRight className="size-4" />
      </button>
      <NodeViewContent id={bodyId} className="toggle-body" />
    </NodeViewWrapper>
  );
}
