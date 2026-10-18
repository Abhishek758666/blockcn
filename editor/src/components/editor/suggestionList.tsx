import { forwardRef, useEffect, useId, useImperativeHandle, useLayoutEffect, useState } from "react";
import type { Editor } from "@tiptap/core";
import { positionPopup as position, setPopupAria } from "../../editor-core/popup";
import { ReactRenderer } from "@tiptap/react";
import type { SuggestionProps, SuggestionKeyDownProps } from "@tiptap/suggestion";
import { getMessages } from "../../editor-core/i18n/I18n";
import { editorDirection } from "../../editor-core/direction";
import type { Messages } from "../../editor-core/i18n/messages";

interface SuggestionEntry {
  id: string;
  label: string;
  /** Palette name for a mention chip. Emoji rows leave this unset. */
  color?: string;
}

interface SuggestionListHandle {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

const SuggestionList = forwardRef<
  SuggestionListHandle,
  {
    items: SuggestionEntry[];
    command: (item: SuggestionEntry) => void;
    noResults: string;
    userData?: boolean;
    /** Accessible name of the listbox. */
    listLabel?: string;
    /** Gets combobox ARIA pointing at this list while it's open. */
    editor?: Editor;
  }
>(function SuggestionList({ items, command, noResults, userData, listLabel, editor }, ref) {
  const [index, setIndex] = useState(0);
  const listId = useId();
  const optionId = (itemIndex: number) => `${listId}-option-${itemIndex}`;

  // The caret stays in the editor, which points at the highlighted option.
  useLayoutEffect(() => {
    if (!editor) return;
    if (items.length === 0) setPopupAria(editor, null);
    else setPopupAria(editor, { controls: listId, active: optionId(Math.min(index, items.length - 1)) });
  });
  useEffect(() => () => {
    if (editor) setPopupAria(editor, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  useEffect(() => {
    setIndex(0);
  }, [items]);

  useImperativeHandle(ref, () => ({
    onKeyDown({ event }) {
      // With nothing to pick, let the editor have Enter/Tab/arrows; the
      // suggestion closes once the caret leaves the trigger text.
      if (items.length === 0) return false;
      if (event.key === "ArrowDown") {
        setIndex((current) => (current + 1) % Math.max(items.length, 1));
        return true;
      }
      if (event.key === "ArrowUp") {
        setIndex((current) => (current + Math.max(items.length, 1) - 1) % Math.max(items.length, 1));
        return true;
      }
      if (event.key === "Enter") {
        const item = items[index];
        if (item) command(item);
        return true;
      }
      return false;
    },
  }));

  if (items.length === 0) {
    return <div className="suggestion-list">{noResults}</div>;
  }

  return (
    <div className="suggestion-list" role="listbox" id={listId} aria-label={listLabel}>
      {items.map((item, itemIndex) => (
        <button
          key={item.id}
          id={optionId(itemIndex)}
          type="button"
          role="option"
          aria-selected={itemIndex === index}
          // People's names and other user data: not translated (also by the browser).
          translate={userData ? "no" : undefined}
          className={itemIndex === index ? "is-selected" : undefined}
          onMouseDown={(event) => {
            event.preventDefault();
            command(item);
          }}
        >
          {item.color ? (
            <span className="mention" data-color={item.color}>
              {item.label}
            </span>
          ) : (
            item.label
          )}
        </button>
      ))}
    </div>
  );
});


/**
 * Popup renderer for @tiptap/suggestion. `label` is what the list shows;
 * `noResults` picks the empty-list text. Both get the editor's messages.
 */
export function suggestionRenderer<T extends SuggestionEntry>(
  label: (item: T, messages: Messages) => string,
  noResults: (messages: Messages) => string = (messages) => messages.mention.noResults,
  {
    userData = false,
    listLabel,
    color,
  }: {
    userData?: boolean;
    listLabel?: (messages: Messages) => string;
    color?: (item: T) => string;
  } = {},
) {
  return () => {
    let component: ReactRenderer<SuggestionListHandle> | null = null;
    let anchor: HTMLElement | null = null;

    const entries = (props: SuggestionProps<T>) =>
      props.items.map((item) => ({
        id: item.id,
        label: label(item, getMessages(props.editor)),
        color: color?.(item),
        item,
      }));

    return {
      onStart: (props: SuggestionProps<T>) => {
        anchor = document.createElement("div");
        anchor.className = "suggestion-anchor";
        anchor.dir = editorDirection(props.editor);
        document.body.appendChild(anchor);
        const listed = entries(props);
        component = new ReactRenderer(SuggestionList, {
          editor: props.editor,
          props: {
            items: listed,
            noResults: noResults(getMessages(props.editor)),
            listLabel: listLabel?.(getMessages(props.editor)),
            userData,
            editor: props.editor,
            command: (entry: SuggestionEntry & { item?: T }) => {
              const match = listed.find((item) => item.id === entry.id);
              if (match) props.command(match.item);
            },
          },
        });
        anchor.appendChild(component.element);
        const rect = props.clientRect?.();
        if (rect) position(anchor, rect);
      },
      onUpdate: (props: SuggestionProps<T>) => {
        const listed = entries(props);
        component?.updateProps({
          items: listed,
          noResults: noResults(getMessages(props.editor)),
          listLabel: listLabel?.(getMessages(props.editor)),
          command: (entry: SuggestionEntry) => {
            const match = listed.find((item) => item.id === entry.id);
            if (match) props.command(match.item);
          },
        });
        const rect = props.clientRect?.();
        if (rect && anchor) position(anchor, rect);
      },
      onKeyDown: (props: SuggestionKeyDownProps) => component?.ref?.onKeyDown(props) ?? false,
      onExit: () => {
        component?.destroy();
        anchor?.remove();
        component = null;
        anchor = null;
      },
    };
  };
}
