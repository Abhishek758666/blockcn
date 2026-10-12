import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { ReactRenderer } from "@tiptap/react";
import { computePosition, flip, offset, shift } from "@floating-ui/dom";
import type { SuggestionProps, SuggestionKeyDownProps } from "@tiptap/suggestion";

interface SuggestionEntry {
  id: string;
  label: string;
}

interface SuggestionListHandle {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

const SuggestionList = forwardRef<
  SuggestionListHandle,
  { items: SuggestionEntry[]; command: (item: SuggestionEntry) => void }
>(function SuggestionList({ items, command }, ref) {
  const [index, setIndex] = useState(0);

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
    return <div className="suggestion-list">No matches</div>;
  }

  return (
    <div className="suggestion-list" role="listbox">
      {items.map((item, itemIndex) => (
        <button
          key={item.id}
          type="button"
          role="option"
          aria-selected={itemIndex === index}
          className={itemIndex === index ? "is-selected" : undefined}
          onMouseDown={(event) => {
            event.preventDefault();
            command(item);
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
});

function position(anchor: HTMLElement, rect: DOMRect) {
  void computePosition({ getBoundingClientRect: () => rect }, anchor, {
    placement: "bottom-start",
    middleware: [offset(6), flip(), shift({ padding: 8 })],
  }).then(({ x, y }) => {
    Object.assign(anchor.style, { left: `${x}px`, top: `${y}px` });
  });
}

/** Popup renderer for @tiptap/suggestion. `label` is what the list shows. */
export function suggestionRenderer<T extends SuggestionEntry>(label: (item: T) => string) {
  return () => {
    let component: ReactRenderer<SuggestionListHandle> | null = null;
    let anchor: HTMLElement | null = null;

    const entries = (props: SuggestionProps<T>) =>
      props.items.map((item) => ({ id: item.id, label: label(item), item }));

    return {
      onStart: (props: SuggestionProps<T>) => {
        anchor = document.createElement("div");
        anchor.className = "suggestion-anchor";
        document.body.appendChild(anchor);
        const listed = entries(props);
        component = new ReactRenderer(SuggestionList, {
          editor: props.editor,
          props: {
            items: listed,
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
