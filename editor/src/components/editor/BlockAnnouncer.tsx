"use client";

import { useEffect, useState } from "react";
import type { Transaction } from "@tiptap/pm/state";
import { useEditorContext } from "../../components/editor/editorContext";
import { ANNOUNCE_META } from "../../editor-core/a11y/announce";

/**
 * Polite live region for block moved, deleted, and turned-into. It stays
 * mounted so a screen reader hears a text change, not a region that appears
 * already filled.
 */
export function BlockAnnouncer() {
  const editor = useEditorContext();
  const [text, setText] = useState("");

  useEffect(() => {
    const onTransaction = ({ transaction }: { transaction: Transaction }) => {
      const message = transaction.getMeta(ANNOUNCE_META);
      if (typeof message === "string" && message) setText(message);
    };
    editor.on("transaction", onTransaction);
    return () => {
      editor.off("transaction", onTransaction);
    };
  }, [editor]);

  return (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true" data-block-announcer="">
      {text}
    </div>
  );
}
