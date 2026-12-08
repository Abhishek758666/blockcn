"use client";

/**
 * The editor's UI kit: everything it renders from your component library goes through here,
 * so the rest of the editor stays the same whichever library you use.
 *
 * This is the Radix version. `kit.base.tsx` (Base UI) and `kit.aria.tsx` (React Aria) export
 * the same names with the same props, written against their own library. All three install as
 * `kit.tsx`; blockcn.dev picks one by your components.json style (scripts/build-registry.mjs).
 * Each one imports only your `@/components/ui/*` and its own library.
 */
import { useMemo, useRef, type ComponentProps, type ReactElement, type ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import { Direction } from "radix-ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { Toggle, toggleVariants } from "@/components/ui/toggle";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export { Button, buttonVariants, Toggle, toggleVariants, Input, Textarea, Separator, ScrollArea };
export { Tabs, TabsContent, TabsList, TabsTrigger };
export { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle };

type Side = "top" | "right" | "bottom" | "left";
/** A box in viewport coordinates. */
type Box = { left: number; top: number; width: number; height: number };
type Align = "start" | "center" | "end";

function focusEditor(editor: Editor) {
  return (event: Event) => {
    event.preventDefault();
    // A popup can close while the page unmounts, after the editor is gone.
    if (!editor.isDestroyed) editor.commands.focus();
  };
}

/**
 * An unstyled button for opening a popover or menu, when the trigger needs its own look
 * (a toolbar toggle, a color dot, a block placeholder).
 */
export function TriggerButton({ type = "button", ...props }: ComponentProps<"button">) {
  return <button type={type} {...props} />;
}

/** Text direction for the popups inside the editor (menus open and arrow keys move the right way). */
export function DirectionProvider({ dir, children }: { dir: "ltr" | "rtl"; children: ReactNode }) {
  return <Direction.Provider dir={dir}>{children}</Direction.Provider>;
}

/** A label (and shortcut) shown over `children`, which must be a single button element. */
export function IconTooltip({ label, side = "top", children }: { label: ReactNode; side?: Side; children: ReactElement }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side={side}>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export type EditorPopoverProps = {
  /** The button that opens it: a single button element. */
  trigger: ReactElement;
  /** Tooltip on the trigger. */
  tooltip?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: Side;
  align?: Align;
  className?: string;
  "aria-label"?: string;
  /** Focus goes back to this editor when it closes. */
  returnFocusTo?: Editor;
  /** Focus stays where it is when it opens and closes. */
  keepFocus?: boolean;
  onContentMouseDown?: (event: React.MouseEvent) => void;
  onContentKeyDown?: (event: React.KeyboardEvent) => void;
  children: ReactNode;
};

/** A popover opened from a button, optionally with a tooltip on that button. */
export function EditorPopover({
  trigger,
  tooltip,
  open,
  onOpenChange,
  side,
  align,
  className,
  returnFocusTo,
  keepFocus,
  onContentMouseDown,
  onContentKeyDown,
  children,
  ...aria
}: EditorPopoverProps) {
  const popoverTrigger = <PopoverTrigger asChild>{trigger}</PopoverTrigger>;
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      {tooltip ? <IconTooltip label={tooltip}>{popoverTrigger}</IconTooltip> : popoverTrigger}
      <PopoverContent
        side={side}
        align={align}
        className={className}
        aria-label={aria["aria-label"]}
        onMouseDown={onContentMouseDown}
        onKeyDown={onContentKeyDown}
        onOpenAutoFocus={keepFocus ? (event) => event.preventDefault() : undefined}
        onCloseAutoFocus={returnFocusTo ? focusEditor(returnFocusTo) : keepFocus ? (event) => event.preventDefault() : undefined}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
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
  // eslint-disable-next-line react-hooks/refs -- latest-value ref: written each render, read only in effects and event handlers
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

export type MenuProps = {
  /** The button that opens it (a single button element), or the viewport box to open under. */
  trigger: ReactElement | { rect: Box | null };
  /** Tooltip on the trigger button. */
  tooltip?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Whether the rest of the page is inert while it is open. Defaults to true. */
  modal?: boolean;
  side?: Side;
  align?: Align;
  className?: string;
  "aria-label"?: string;
  /** Focus goes back to this editor when it closes. */
  returnFocusTo?: Editor;
  children: ReactNode;
};

/** A dropdown menu. Children are Menu* parts. */
export function Menu({ trigger, tooltip, open, onOpenChange, modal, side, align, className, returnFocusTo, children, ...aria }: MenuProps) {
  const anchored = !("type" in trigger);
  const rect = anchored ? trigger.rect : null;
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange} modal={modal}>
      {anchored ? (
        <DropdownMenuTrigger asChild>
          <span
            aria-hidden="true"
            tabIndex={-1}
            className="pointer-events-none fixed"
            style={rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : { display: "none" }}
          />
        </DropdownMenuTrigger>
      ) : tooltip ? (
        <IconTooltip label={tooltip}>
          <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
        </IconTooltip>
      ) : (
        <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      )}
      <DropdownMenuContent
        side={side}
        align={align}
        className={className}
        aria-label={aria["aria-label"]}
        // An anchored trigger is an empty stand-in, so it can't name the menu.
        {...(anchored ? { "aria-labelledby": undefined } : {})}
        onCloseAutoFocus={returnFocusTo ? focusEditor(returnFocusTo) : undefined}
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type MenuItemProps = {
  onSelect?: () => void;
  disabled?: boolean;
  variant?: "default" | "destructive";
  className?: string;
  "aria-current"?: "true";
  children: ReactNode;
};

export function MenuItem({ onSelect, ...props }: MenuItemProps) {
  return <DropdownMenuItem onClick={onSelect} {...props} />;
}

export function MenuCheckboxItem({ checked, onSelect, children }: { checked: boolean; onSelect: () => void; children: ReactNode }) {
  return (
    <DropdownMenuCheckboxItem checked={checked} onClick={onSelect}>
      {children}
    </DropdownMenuCheckboxItem>
  );
}

export function MenuRadioGroup({ value, onValueChange, children }: { value: string; onValueChange: (value: string) => void; children: ReactNode }) {
  return (
    <DropdownMenuRadioGroup value={value} onValueChange={onValueChange}>
      {children}
    </DropdownMenuRadioGroup>
  );
}

export function MenuRadioItem({ value, children }: { value: string; children: ReactNode }) {
  return <DropdownMenuRadioItem value={value}>{children}</DropdownMenuRadioItem>;
}

export function MenuSeparator() {
  return <DropdownMenuSeparator />;
}

/** Items under a heading. */
export function MenuGroup({ label, labelClassName, children }: { label?: ReactNode; labelClassName?: string; children: ReactNode }) {
  return (
    <DropdownMenuGroup>
      {label ? <DropdownMenuLabel className={labelClassName}>{label}</DropdownMenuLabel> : null}
      {children}
    </DropdownMenuGroup>
  );
}

/** A submenu: `label` is its item in the parent menu. */
export function MenuSub({ label, className, children }: { label: ReactNode; className?: string; children: ReactNode }) {
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>{label}</DropdownMenuSubTrigger>
      <DropdownMenuSubContent className={className}>{children}</DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

export type EditorDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
  dir?: "ltr" | "rtl";
  showCloseButton?: boolean;
  /** Leave focus where it is when it closes, instead of returning it to what opened it. */
  keepFocusOnClose?: boolean;
  onKeyDown?: (event: React.KeyboardEvent) => void;
  children: ReactNode;
};

/** A modal dialog. Use DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose inside. */
export function EditorDialog({ open, onOpenChange, className, dir, showCloseButton, keepFocusOnClose, onKeyDown, children }: EditorDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={className}
        dir={dir}
        showCloseButton={showCloseButton}
        onKeyDown={onKeyDown}
        onCloseAutoFocus={keepFocusOnClose ? (event) => event.preventDefault() : undefined}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}
