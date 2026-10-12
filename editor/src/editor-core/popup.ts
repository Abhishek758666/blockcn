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
