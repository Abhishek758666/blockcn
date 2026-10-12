import { computePosition, flip, offset, shift, size, type SizeOptions } from "@floating-ui/dom";

/** Popups never get wider than the viewport minus an 8px margin on each side. */
export const POPUP_VIEWPORT_MARGIN = 8;

/**
 * floating-ui `size` options shared by the editor's popups (slash menu,
 * suggestions, bubble toolbars): cap width and height at the space available,
 * so they fit on a narrow phone screen.
 */
export const popupSize: SizeOptions = {
  padding: POPUP_VIEWPORT_MARGIN,
  apply({ availableWidth, availableHeight, elements }) {
    Object.assign(elements.floating.style, {
      maxWidth: `${Math.max(0, availableWidth)}px`,
      maxHeight: `${Math.max(0, availableHeight)}px`,
    });
  },
};

/** Places a body-level popup `anchor` below `rect`, flipping and shrinking it to fit. */
export function positionPopup(anchor: HTMLElement, rect: DOMRect) {
  // editor.css: .blockcn-popup { max-width: calc(100vw - 16px) }
  anchor.classList.add("blockcn-popup");
  void computePosition({ getBoundingClientRect: () => rect }, anchor, {
    placement: "bottom-start",
    middleware: [offset(6), flip({ padding: POPUP_VIEWPORT_MARGIN }), shift({ padding: POPUP_VIEWPORT_MARGIN }), size(popupSize)],
  }).then(({ x, y }) => {
    Object.assign(anchor.style, { left: `${x}px`, top: `${y}px` });
  });
}

const ARIA_ATTRS = ["aria-controls", "aria-expanded", "aria-haspopup", "aria-autocomplete", "aria-activedescendant"];

/**
 * Ties the editable element to an open listbox popup (slash menu, mention or
 * emoji suggestions): while it's open the editor is a `combobox` that
 * controls the list, with `aria-activedescendant` on the highlighted option.
 * `null` restores the plain `textbox`. ProseMirror leaves these attributes
 * alone, since its own computed values don't change.
 */
export function setPopupAria(
  editor: { view: { dom: Element }; isDestroyed: boolean },
  popup: { controls: string; active?: string | null } | null,
) {
  if (editor.isDestroyed) return;
  const dom = editor.view.dom;
  if (!popup) {
    if (dom.getAttribute("role") === "combobox") dom.setAttribute("role", "textbox");
    for (const name of ARIA_ATTRS) dom.removeAttribute(name);
    return;
  }
  dom.setAttribute("role", "combobox");
  dom.setAttribute("aria-expanded", "true");
  dom.setAttribute("aria-haspopup", "listbox");
  dom.setAttribute("aria-autocomplete", "list");
  dom.setAttribute("aria-controls", popup.controls);
  if (popup.active) dom.setAttribute("aria-activedescendant", popup.active);
  else dom.removeAttribute("aria-activedescendant");
}
