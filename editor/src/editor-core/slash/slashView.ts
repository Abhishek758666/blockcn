import type { Editor } from "@tiptap/core";
import type { SlashCategory, SlashItem } from "./items";

/** Narrows the items the suggestion plugin already matched. */
export type SlashMenuFilter = (items: SlashItem[], query: string, editor: Editor) => SlashItem[];

/** Replaces one slash row. The React menu renders the return value. */
export type SlashMenuRenderItem = (item: SlashItem) => unknown;

/** What a slash popup needs. `emptyState` and `renderItem` are owned by the renderer. */
export interface SlashMenuProps {
  categories: SlashCategory[];
  items: SlashItem[];
  query: string;
  command: (item: SlashItem) => void;
  editor: Editor;
  noResults: string;
  listLabel: string;
  emptyState?: unknown;
  renderItem?: SlashMenuRenderItem;
}

/** A framework's slash popup. The suggestion plugin calls these. */
export interface SlashMenuView {
  update(props: SlashMenuProps): void;
  onKeyDown(event: KeyboardEvent): boolean;
  destroy(): void;
}

/** Builds the popup into `anchor`, which is already on `document.body`. */
export type SlashMenuRenderer = (props: SlashMenuProps, anchor: HTMLElement) => SlashMenuView;
