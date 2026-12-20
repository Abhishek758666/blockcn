import { Node, type AnyExtension, type Editor, type NodeConfig } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import { isEditorLocked } from "../lock/EditorLock";

/** Flags a node can set so core UI does not special-case its name. */
export interface BlockcnNodeFlags {
  /** Hide the text formatting toolbar when this node is selected or active. */
  hideTextToolbar?: boolean;
}

export interface BlockcnStorage {
  blockcn: {
    hideTextToolbar: boolean;
  };
}

/** Storage object for `addStorage()`. */
export function blockcnStorage(flags: BlockcnNodeFlags = {}): BlockcnStorage {
  return {
    blockcn: {
      hideTextToolbar: flags.hideTextToolbar ?? false,
    },
  };
}

type BlockcnNodeConfig<Options, Storage> = Partial<NodeConfig<Options, Storage & BlockcnStorage>> & {
  /** Merged into `storage.blockcn`. Stripped before the node is created. */
  blockcn?: BlockcnNodeFlags;
};

/**
 * `Node.create` that stores `storage.blockcn`. Pass `blockcn: { hideTextToolbar: true }`
 * so the text toolbar stays hidden while the node is selected or active.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- same defaults as Tiptap's Node.create
export function defineBlockcnNode<Options = any, Storage extends Record<string, any> = Record<string, never>>(
  config: BlockcnNodeConfig<Options, Storage>,
) {
  const { blockcn, addStorage, ...rest } = config;
  return Node.create<Options, Storage & BlockcnStorage>({
    ...rest,
    addStorage() {
      const extra = addStorage?.call(this) ?? ({} as Storage);
      return {
        ...extra,
        ...blockcnStorage(blockcn),
      };
    },
  });
}

function storageHidesTextToolbar(storage: unknown): boolean {
  if (!storage || typeof storage !== "object" || !("blockcn" in storage)) return false;
  const blockcn = (storage as { blockcn?: { hideTextToolbar?: boolean } }).blockcn;
  return blockcn?.hideTextToolbar === true;
}

/** True when an active node asked the text toolbar to stay hidden. */
function activeNodeHidesTextToolbar(editor: Editor): boolean {
  const extensions = editor.extensionManager?.extensions;
  if (!extensions) return false;
  return extensions.some(
    (extension: AnyExtension) =>
      extension.type === "node" &&
      storageHidesTextToolbar(extension.storage) &&
      editor.isActive(extension.name),
  );
}

/** Default visibility for the text formatting toolbar. */
export function shouldShowTextToolbar({
  editor,
  state,
}: {
  editor: Editor;
  state: Editor["state"];
}): boolean {
  if (!editor.isEditable || state.selection.empty) return false;
  if (isEditorLocked(state)) return false;
  // A node selection is not a text selection.
  if (state.selection instanceof NodeSelection) return false;
  // A whole table row or column (a grip's selection) gets the grip's menu instead.
  const cells = state.selection as { isRowSelection?: () => boolean; isColSelection?: () => boolean };
  if (cells.isRowSelection?.() || cells.isColSelection?.()) return false;
  if (activeNodeHidesTextToolbar(editor)) return false;
  return true;
}
