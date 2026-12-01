/**
 * Where the editor meets your component library. The rest of the editor renders your own
 * `@/components/ui/*` and spreads these helpers onto them, so it stays the same for every
 * library; only this file differs.
 *
 * This is the Radix version; `primitives.base.tsx` is the Base UI one. Both install as
 * `primitives.tsx`, and blockcn.dev picks one by your components.json style
 * (scripts/build-registry.mjs). Keep their exports identical.
 */
import { useMemo, useRef, type ReactElement, type ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import { Direction } from "radix-ui";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";

/** Props that make a trigger (tooltip, menu, popover) render as `element` instead of its own button. */
export function triggerAs(element: ReactElement) {
  return { asChild: true as const, children: element };
}

/** For popover, menu, and dialog content: when it closes, focus goes back to the editor. */
export function returnFocusToEditor(editor: Editor) {
  return {
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      // A popover can close while the page unmounts, after the editor is gone.
      if (!editor.isDestroyed) editor.commands.focus();
    },
  };
}

/** For content that should not move focus when it opens or closes. */
export function keepFocus() {
  return {
    onOpenAutoFocus: (event: Event) => event.preventDefault(),
    onCloseAutoFocus: (event: Event) => event.preventDefault(),
  };
}

/** For content that leaves focus where it is when it closes. */
export function noReturnFocus() {
  return { onCloseAutoFocus: (event: Event) => event.preventDefault() };
}

/** Text direction for the primitives inside the editor (menus open and arrow keys move the right way). */
export function DirectionProvider({ dir, children }: { dir: "ltr" | "rtl"; children: ReactNode }) {
  return <Direction.Provider dir={dir}>{children}</Direction.Provider>;
}

export type AnchoredPopoverProps = {
  /** The viewport box to sit under; read whenever the popover positions itself. */
  getRect: () => DOMRect;
  onClose: () => void;
  /** Move focus into the popover when it opens. */
  focusOnOpen: boolean;
  /** Called instead of returning focus to a trigger when it closes. */
  onCloseFocus: () => void;
  /** A press outside on this target does not close the popover. */
  keepOpenOnPress: (target: Node) => boolean;
  dir?: "ltr" | "rtl";
  "aria-label"?: string;
  className?: string;
  /** Extra `data-*` attributes for the content element. */
  data?: Record<`data-${string}`, string>;
  children: ReactNode;
};

/** An always-open popover placed under a box in the text rather than under a trigger. */
export function AnchoredPopover({
  getRect,
  onClose,
  focusOnOpen,
  onCloseFocus,
  keepOpenOnPress,
  dir,
  className,
  data,
  children,
  ...aria
}: AnchoredPopoverProps) {
  const latest = useRef(getRect);
  latest.current = getRect;
  const anchor = useMemo(() => ({ current: { getBoundingClientRect: () => latest.current() } }), []);
  return (
    <Popover open onOpenChange={(next) => (next ? undefined : onClose())}>
      <PopoverAnchor virtualRef={anchor} />
      <PopoverContent
        side="bottom"
        align="start"
        dir={dir}
        aria-label={aria["aria-label"]}
        className={className}
        {...data}
        onOpenAutoFocus={(event) => {
          if (!focusOnOpen) event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onCloseFocus();
        }}
        onInteractOutside={(event) => {
          if (keepOpenOnPress(event.target as Node)) event.preventDefault();
        }}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}
