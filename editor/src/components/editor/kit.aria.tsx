"use client";

/**
 * The editor's UI kit: everything it renders from your component library goes through here,
 * so the rest of the editor stays the same whichever library you use.
 *
 * This is the React Aria version. `kit.radix.tsx` (Radix) and `kit.base.tsx` (Base UI) export
 * the same names with the same props, written against their own library. All three install as
 * `kit.tsx`; blockcn.dev picks one by your components.json style (scripts/build-registry.mjs).
 * Each one imports only your `@/components/ui/*` and its own library.
 *
 * React Aria's shadcn components are shaped differently: the *Trigger components wrap both the
 * trigger and the popup, Popover/Tooltip/DropdownMenu are the popup itself, buttons fire
 * `onPress`, and menus build a collection (selection lives on sections). The wrappers below keep
 * the editor's API and translate.
 */
import {
  isValidElement,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react";
import type { Editor } from "@tiptap/core";
import { Button as AriaButton, I18nProvider, Pressable } from "react-aria-components";
import { Button as UiButton, buttonVariants } from "@/components/ui/button";
import { Toggle as UiToggle, toggleVariants } from "@/components/ui/toggle";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tabs as UiTabs,
  TabsContent as UiTabsContent,
  TabsList as UiTabsList,
  TabsTrigger as UiTabsTrigger,
} from "@/components/ui/tabs";
import { Tooltip, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export { buttonVariants, toggleVariants, Input, Textarea, Separator, ScrollArea };
export { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle };

type Side = "top" | "right" | "bottom" | "left";
type Align = "start" | "center" | "end";
/** A box in viewport coordinates. */
type Box = { left: number; top: number; width: number; height: number };

/** React Aria's `placement` from a side and an alignment. */
function placement(side: Side = "bottom", align: Align = "center") {
  return (align === "center" ? side : `${side} ${align}`) as "bottom";
}

/** The text of a node, for a menu item's typeahead (`textValue`). */
function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children);
  return "";
}

/** React Aria returns focus to the trigger when a popup closes; then hand it to the editor. */
function focusEditorAfterClose(editor: Editor) {
  requestAnimationFrame(() => {
    if (!editor.isDestroyed) editor.commands.focus();
  });
}

/** Re-render on scroll and resize, so a fixed element follows a box in the text. */
function useRemeasure() {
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
}

function boxStyle(rect: Box | null) {
  return rect
    ? ({ position: "fixed", left: rect.left, top: rect.top, width: rect.width, height: rect.height, pointerEvents: "none" } as const)
    : ({ display: "none" } as const);
}

type UiButtonProps = ComponentProps<typeof UiButton>;
type ButtonProps = Omit<UiButtonProps, "onPress" | "isDisabled" | "onClick"> & {
  disabled?: boolean;
  /** Fired on press (pointer or keyboard). React Aria presses do not bubble, so `stopPropagation` is a no-op. */
  onClick?: (event: { stopPropagation: () => void }) => void;
};

/** Your Button, with `disabled` and `onClick` mapped to React Aria's `isDisabled` and `onPress`. */
export function Button({ disabled, onClick, ...props }: ButtonProps) {
  return (
    <UiButton
      isDisabled={disabled}
      onPress={onClick ? () => onClick({ stopPropagation: () => {} }) : undefined}
      {...props}
    />
  );
}

type UiToggleProps = ComponentProps<typeof UiToggle>;
type ToggleProps = Omit<UiToggleProps, "isSelected" | "onChange" | "isDisabled"> & {
  pressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  disabled?: boolean;
};

/** Your Toggle, with `pressed`/`onPressedChange`/`disabled` mapped to React Aria's names. */
export function Toggle({ pressed, onPressedChange, disabled, ...props }: ToggleProps) {
  return <UiToggle isSelected={pressed} onChange={onPressedChange} isDisabled={disabled} {...props} />;
}

/** Your Tabs, driven by `value` like the Radix and Base UI ones. */
export function Tabs({ value, onValueChange, children, className }: { value: string; onValueChange: (value: string) => void; children: ReactNode; className?: string }) {
  return (
    <UiTabs selectedKey={value} onSelectionChange={(key) => onValueChange(String(key))} className={className}>
      {children}
    </UiTabs>
  );
}

export function TabsList({
  className,
  variant,
  children,
}: {
  className?: string;
  variant?: "default" | "line";
  children: ReactNode;
}) {
  return (
    <UiTabsList variant={variant} className={className}>
      {children}
    </UiTabsList>
  );
}

/** `onClick` is accepted for parity; selection already goes through Tabs' `onValueChange`. */
export function TabsTrigger({ value, className, children }: { value: string; className?: string; onClick?: () => void; children: ReactNode }) {
  return (
    <UiTabsTrigger id={value} className={className}>
      {children}
    </UiTabsTrigger>
  );
}

export function TabsContent({ value, className, onKeyDown, children }: { value: string; className?: string; onKeyDown?: (event: React.KeyboardEvent) => void; children: ReactNode }) {
  return (
    <UiTabsContent id={value} className={className}>
      <div className="contents" onKeyDown={onKeyDown}>
        {children}
      </div>
    </UiTabsContent>
  );
}

/**
 * An unstyled button for opening a popover or menu, when the trigger needs its own look
 * (a toolbar toggle, a color dot, a block placeholder). React Aria's triggers only attach
 * to its own pressable components, so this is React Aria's Button.
 */
export function TriggerButton({ type = "button", disabled, onClick, onMouseDown, className, children, ...rest }: ComponentProps<"button">) {
  return (
    <AriaButton
      type={type}
      isDisabled={disabled}
      onPress={onClick ? () => onClick(new MouseEvent("click") as unknown as React.MouseEvent<HTMLButtonElement>) : undefined}
      onMouseDown={onMouseDown}
      className={className}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </AriaButton>
  );
}

/** Text direction for the popups inside the editor (menus open and arrow keys move the right way). */
export function DirectionProvider({ dir, children }: { dir: "ltr" | "rtl"; children: ReactNode }) {
  // React Aria reads direction from the locale.
  return <I18nProvider locale={dir === "rtl" ? "ar" : "en-US"}>{children}</I18nProvider>;
}

/** A label (and shortcut) shown over `children`, which must be a single button element. */
export function IconTooltip({ label, side = "top", children }: { label: ReactNode; side?: Side; children: ReactElement }) {
  return (
    <TooltipTrigger>
      {children}
      <Tooltip placement={side}>{label}</Tooltip>
    </TooltipTrigger>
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
  const [ownOpen, setOwnOpen] = useState(false);
  const change = (next: boolean) => {
    (onOpenChange ?? setOwnOpen)(next);
    if (!next && returnFocusTo) focusEditorAfterClose(returnFocusTo);
  };
  return (
    <PopoverTrigger isOpen={open ?? ownOpen} onOpenChange={change}>
      {tooltip ? <IconTooltip label={tooltip}>{trigger}</IconTooltip> : trigger}
      <Popover placement={placement(side, align)} className={className} aria-label={aria["aria-label"]} isNonModal={keepFocus}>
        <div className="contents" onMouseDown={onContentMouseDown} onKeyDown={onContentKeyDown}>
          {children}
        </div>
      </Popover>
    </PopoverTrigger>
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

/**
 * An always-open popover placed under a box in the text rather than under a trigger: React
 * Aria's Popover positions against `triggerRef`, an invisible fixed element over that box.
 * Focus moves in only through the content's own autoFocus (`focusOnOpen` is for parity).
 */
export function AnchoredPopover({
  getRect,
  onClose,
  onCloseFocus,
  keepOpenOnPress,
  dir,
  className,
  data,
  children,
  ...aria
}: AnchoredPopoverProps) {
  useRemeasure();
  const anchor = useRef<HTMLSpanElement>(null);
  return (
    <>
      <span ref={anchor} aria-hidden="true" style={boxStyle(getRect())} />
      <Popover
        isOpen
        onOpenChange={(next) => {
          if (next) return;
          onClose();
          requestAnimationFrame(onCloseFocus);
        }}
        triggerRef={anchor}
        placement="bottom start"
        isNonModal
        shouldCloseOnInteractOutside={(element) => !keepOpenOnPress(element)}
        className={className}
        aria-label={aria["aria-label"]}
      >
        <div className="contents" dir={dir} {...data}>
          {children}
        </div>
      </Popover>
    </>
  );
}

export type MenuProps = {
  /** The button that opens it (a single button element), or the viewport box to open under. */
  trigger: ReactElement | { rect: Box | null };
  /** Tooltip on the trigger button. */
  tooltip?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Whether the rest of the page is inert while it is open. React Aria menus decide this themselves. */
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
export function Menu({ trigger, tooltip, open, onOpenChange, side, align, className, returnFocusTo, children, ...aria }: MenuProps) {
  useRemeasure();
  const [ownOpen, setOwnOpen] = useState(false);
  const anchored = !("type" in trigger);
  const change = (next: boolean) => {
    (onOpenChange ?? setOwnOpen)(next);
    if (!next && returnFocusTo) focusEditorAfterClose(returnFocusTo);
  };
  const triggerElement = anchored ? (
    <Pressable>
      <span aria-hidden="true" tabIndex={-1} style={boxStyle(trigger.rect)} />
    </Pressable>
  ) : (
    trigger
  );
  return (
    <DropdownMenuTrigger isOpen={open ?? ownOpen} onOpenChange={change}>
      {tooltip && !anchored ? <IconTooltip label={tooltip}>{triggerElement}</IconTooltip> : triggerElement}
      <DropdownMenu placement={placement(side, align ?? "start")} className={className} aria-label={aria["aria-label"]}>
        {children}
      </DropdownMenu>
    </DropdownMenuTrigger>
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

export function MenuItem({ onSelect, disabled, variant, className, children, ...rest }: MenuItemProps) {
  return (
    <DropdownMenuItem
      onAction={onSelect}
      isDisabled={disabled}
      variant={variant}
      className={className}
      textValue={textOf(children)}
      data-current={rest["aria-current"]}
    >
      {children}
    </DropdownMenuItem>
  );
}

/** One checkable item: a section of its own with multiple selection. */
export function MenuCheckboxItem({ checked, onSelect, children }: { checked: boolean; onSelect: () => void; children: ReactNode }) {
  return (
    <DropdownMenuGroup selectionMode="multiple" selectedKeys={checked ? ["checked"] : []} onSelectionChange={() => onSelect()}>
      <DropdownMenuItem id="checked" textValue={textOf(children)}>
        {children}
      </DropdownMenuItem>
    </DropdownMenuGroup>
  );
}

export function MenuRadioGroup({ value, onValueChange, children }: { value: string; onValueChange: (value: string) => void; children: ReactNode }) {
  return (
    <DropdownMenuGroup
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[value]}
      onSelectionChange={(keys) => {
        const [next] = keys === "all" ? [] : [...keys];
        if (next != null) onValueChange(String(next));
      }}
    >
      {children}
    </DropdownMenuGroup>
  );
}

export function MenuRadioItem({ value, children }: { value: string; children: ReactNode }) {
  return (
    <DropdownMenuItem id={value} textValue={textOf(children) || value}>
      {children}
    </DropdownMenuItem>
  );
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
      <DropdownMenuSubTrigger textValue={textOf(label)}>{label}</DropdownMenuSubTrigger>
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
  /** For parity: React Aria returns focus to where it was before the dialog opened. */
  keepFocusOnClose?: boolean;
  onKeyDown?: (event: React.KeyboardEvent) => void;
  children: ReactNode;
};

/** A modal dialog. Use DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose inside. */
export function EditorDialog({ open, onOpenChange, className, dir, showCloseButton, onKeyDown, children }: EditorDialogProps) {
  return (
    <Dialog isOpen={open} onOpenChange={onOpenChange} className={className} showCloseButton={showCloseButton}>
      <div className="contents" dir={dir} onKeyDown={onKeyDown}>
        {children}
      </div>
    </Dialog>
  );
}
