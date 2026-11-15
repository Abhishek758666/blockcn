import { Extension, type Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";

/** Called when a React node view throws. The node's document data is left as it was. */
export type BlockErrorHandler = (error: Error, node: PMNode) => void;

export const BlockError = Extension.create<{ onBlockError?: BlockErrorHandler }>({
  name: "blockError",
  addOptions() {
    return { onBlockError: undefined };
  },
});

/** Reports a node-view throw to `onBlockError`, when one was configured. */
export function reportBlockError(editor: Editor, error: unknown, node: PMNode): Error {
  const caught = error instanceof Error ? error : new Error(String(error));
  const extension = editor.extensionManager.extensions.find((item) => item.name === "blockError");
  const handler = extension?.options.onBlockError as BlockErrorHandler | undefined;
  handler?.(caught, node);
  return caught;
}
