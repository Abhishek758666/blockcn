/**
 * Where the editor meets your component library. The rest of the editor renders your own
 * `@/components/ui/*` and spreads these helpers onto them, so it stays the same for every
 * library; only this file differs.
 *
 * This is the Base UI version; `primitives.radix.tsx` is the Radix one. Both install as
 * `primitives.tsx`, and blockcn.dev picks one by your components.json style
 * (scripts/build-registry.mjs). Keep their exports identical.
 */
import { useLayoutEffect, useReducer, type ReactElement, type ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import { DirectionProvider as BaseDirectionProvider } from "@base-ui/react/direction-provider";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** Props that make a trigger (tooltip, menu, popover) render as `element` instead of its own button. */
export function triggerAs(element: ReactElement) {
  return { render: element };
}

/** For popover, menu, and dialog content: when it closes, focus goes back to the editor. */
export function returnFocusToEditor(editor: Editor) {
  return {
    finalFocus: () => {
      // A popover can close while the page unmounts, after the editor is gone.
      if (!editor.isDestroyed) editor.commands.focus();
      return false;
    },
  };
}

/** For content that should not move focus when it opens or closes. */
export function keepFocus() {
  return { initialFocus: false, finalFocus: false };
}

/** For content that leaves focus where it is when it closes. */
export function noReturnFocus() {
  return { finalFocus: false };
}

/** Text direction for the primitives inside the editor (menus open and arrow keys move the right way). */
export function DirectionProvider({ dir, children }: { dir: "ltr" | "rtl"; children: ReactNode }) {
  return <BaseDirectionProvider direction={dir}>{children}</BaseDirectionProvider>;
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

/**
 * An always-open popover placed under a box in the text rather than under a trigger.
 * Your PopoverContent passes only side and align to Base UI's positioner, so the popover
 * anchors to an invisible fixed-position trigger laid over that box, re-measured on scroll
 * and resize.
 */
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
  const [, remeasure] = useReducer((count: number) => count + 1, 0);
  useLayoutEffect(() => {
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(remeasure);
    };
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  const rect = getRect();
  return (
    <Popover
      open
      onOpenChange={(next, details) => {
        if (next) return;
        if (details.reason === "outside-press" && keepOpenOnPress(details.event.target as Node)) {
          details.cancel();
          return;
        }
        onClose();
      }}
    >
      <PopoverTrigger
        nativeButton={false}
        render={
          <span
            aria-hidden="true"
            tabIndex={-1}
            style={{
              position: "fixed",
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
              pointerEvents: "none",
            }}
          />
        }
      />
      <PopoverContent
        side="bottom"
        align="start"
        dir={dir}
        aria-label={aria["aria-label"]}
        className={className}
        {...data}
        initialFocus={focusOnOpen}
        finalFocus={() => {
          onCloseFocus();
          return false;
        }}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}
