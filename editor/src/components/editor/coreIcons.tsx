import { createElement } from "react";
import {
  ChevronRight,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  Lightbulb,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Pilcrow,
  Quote,
  type LucideIcon,
} from "lucide-react";
import type { BlockIcon } from "../../editor-core/icon";

/** Lucide icons for the core icon ids stored on slash and turn-into items. */
export const CORE_ICONS: Record<string, LucideIcon> = {
  paragraph: Pilcrow,
  heading1: Heading1,
  heading2: Heading2,
  heading3: Heading3,
  heading4: Heading4,
  heading5: Heading5,
  heading6: Heading6,
  bulletList: List,
  orderedList: ListOrdered,
  taskList: ListTodo,
  blockquote: Quote,
  codeBlock: Code2,
  callout: Lightbulb,
  toggle: ChevronRight,
  horizontalRule: Minus,
};

export function resolveBlockIcon(icon: BlockIcon | undefined): LucideIcon | null {
  if (!icon) return null;
  if (typeof icon === "string") return CORE_ICONS[icon] ?? null;
  return icon as LucideIcon;
}

export function BlockIconView({ icon, className }: { icon: BlockIcon | undefined; className?: string }) {
  const resolved = resolveBlockIcon(icon);
  if (!resolved) return null;
  return createElement(resolved, { className });
}
