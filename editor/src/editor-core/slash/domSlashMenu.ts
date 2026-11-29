import { setPopupAria } from "../popup";
import type { SlashItem } from "./items";
import type { SlashMenuRenderer, SlashMenuView } from "./slashView";

const LIST_ID = "blockcn-slash-list";

function optionId(item: SlashItem): string {
  return `blockcn-slash-${item.id}`;
}

/**
 * Slash popup built with DOM nodes. The React app passes its own renderer;
 * this is the default so the core does not import React.
 */
export const domSlashMenu: SlashMenuRenderer = (initial, anchor): SlashMenuView => {
  const list = document.createElement("div");
  list.id = LIST_ID;
  list.className = "blockcn-slash";
  list.setAttribute("role", "listbox");
  anchor.appendChild(list);

  let props = initial;
  let selected = 0;

  const paint = () => {
    const items = props.items;
    selected = items.length === 0 ? 0 : Math.min(selected, items.length - 1);
    list.setAttribute("aria-label", props.listLabel);
    list.replaceChildren();
    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.className = "blockcn-slash-empty";
      empty.textContent = typeof props.emptyState === "string" ? props.emptyState : props.noResults;
      list.appendChild(empty);
      setPopupAria(props.editor, { controls: LIST_ID, active: null });
      return;
    }
    items.forEach((item, index) => {
      const option = document.createElement("button");
      option.type = "button";
      option.id = optionId(item);
      option.className = "blockcn-slash-option";
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", index === selected ? "true" : "false");
      option.tabIndex = -1;
      option.textContent = item.label;
      option.addEventListener("mousedown", (event) => {
        event.preventDefault();
        props.command(item);
      });
      list.appendChild(option);
    });
    setPopupAria(props.editor, { controls: LIST_ID, active: optionId(items[selected]) });
  };

  const move = (next: number) => {
    if (props.items.length === 0) return;
    selected = (next + props.items.length) % props.items.length;
    paint();
  };

  paint();

  return {
    update(next) {
      props = next;
      paint();
    },
    onKeyDown(event) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        move(selected + 1);
        return true;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        move(selected - 1);
        return true;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        const item = props.items[selected];
        if (!item) return false;
        event.preventDefault();
        props.command(item);
        return true;
      }
      return false;
    },
    destroy() {
      list.remove();
    },
  };
};
