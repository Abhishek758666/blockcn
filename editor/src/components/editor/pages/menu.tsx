"use client";

import { forwardRef, useEffect, useId, useImperativeHandle, useState } from "react";
import type { Editor } from "@tiptap/core";
import type { SuggestionKeyDownProps, SuggestionProps } from "@tiptap/suggestion";
import { ReactRenderer } from "@tiptap/react";
import { editorDirection } from "../../../editor-core/direction";
import { getMessages } from "../../../editor-core/i18n/I18n";
import { format } from "../../../editor-core/i18n/messages";
import { positionPopup, setPopupAria } from "../../../editor-core/popup";
import type { PageChoice } from "./types";

function choiceLabel(choice: PageChoice, create: string): string {
  if (choice.create) return format(create, { title: choice.title });
  return choice.icon ? `${choice.icon} ${choice.title}` : choice.title;
}

interface PageMenuHandle {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

const PageMenu = forwardRef<
  PageMenuHandle,
  {
    items: PageChoice[];
    command: (choice: PageChoice) => void;
    listLabel: string;
    noResults: string;
    createLabel: string;
    editor: Editor;
  }
>(function PageMenu({ items, command, listLabel, noResults, createLabel, editor }, ref) {
  const [index, setIndex] = useState(0);
  const listId = useId();
  const safeIndex = items.length === 0 ? 0 : Math.min(index, items.length - 1);

  useEffect(() => {
    setIndex(0);
  }, [items]);

  useEffect(() => {
    if (items.length === 0) {
      setPopupAria(editor, null);
      return;
    }
    setPopupAria(editor, { controls: listId, active: `${listId}-${safeIndex}` });
    return () => setPopupAria(editor, null);
  }, [editor, items.length, listId, safeIndex]);

  useImperativeHandle(ref, () => ({
    onKeyDown({ event }) {
      if (items.length === 0) return false;
      if (event.key === "ArrowDown") {
        setIndex((current) => (current + 1) % items.length);
        return true;
      }
      if (event.key === "ArrowUp") {
        setIndex((current) => (current - 1 + items.length) % items.length);
        return true;
      }
      if (event.key === "Enter") {
        const choice = items[safeIndex];
        if (choice) command(choice);
        return true;
      }
      return false;
    },
  }));

  if (items.length === 0) return <div className="suggestion-list">{noResults}</div>;

  return (
    <div className="suggestion-list" role="listbox" id={listId} aria-label={listLabel}>
      {items.map((item, itemIndex) => (
        <button
          key={item.id}
          id={`${listId}-${itemIndex}`}
          type="button"
          role="option"
          aria-selected={itemIndex === safeIndex}
          translate="no"
          className={`focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${itemIndex === safeIndex ? "is-selected" : ""}`}
          onMouseDown={(event) => {
            event.preventDefault();
            command(item);
          }}
        >
          {choiceLabel(item, createLabel)}
        </button>
      ))}
    </div>
  );
});

function menuProps(props: SuggestionProps<PageChoice>) {
  const messages = getMessages(props.editor);
  return {
    items: props.items,
    listLabel: messages.pages.list,
    noResults: messages.pages.noResults,
    createLabel: messages.pages.create,
    editor: props.editor,
    command: (choice: PageChoice) => props.command(choice),
  };
}

/** Suggestion popup for `[[`. Page titles are the app's data. */
export function pageSuggestionRenderer() {
  return () => {
    let component: ReactRenderer<PageMenuHandle> | null = null;
    let anchor: HTMLElement | null = null;
    let editor: Editor | null = null;

    return {
      onStart(props: SuggestionProps<PageChoice>) {
        editor = props.editor;
        anchor = document.createElement("div");
        anchor.className = "suggestion-anchor";
        anchor.dir = editorDirection(props.editor);
        document.body.appendChild(anchor);
        component = new ReactRenderer(PageMenu, { editor: props.editor, props: menuProps(props) });
        anchor.appendChild(component.element);
        const rect = props.clientRect?.();
        if (rect) positionPopup(anchor, rect);
      },
      onUpdate(props: SuggestionProps<PageChoice>) {
        editor = props.editor;
        component?.updateProps(menuProps(props));
        const rect = props.clientRect?.();
        if (rect && anchor) positionPopup(anchor, rect);
      },
      onKeyDown(props: SuggestionKeyDownProps) {
        return component?.ref?.onKeyDown(props) ?? false;
      },
      onExit() {
        if (editor?.storage.pages) editor.storage.pages.asBlock = false;
        if (editor) setPopupAria(editor, null);
        component?.destroy();
        anchor?.remove();
        component = null;
        anchor = null;
        editor = null;
      },
    };
  };
}
