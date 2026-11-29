import type { LucideIcon } from "lucide-react";
import type { Messages } from "../../../editor-core/i18n/messages";
import {
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  Eraser,
  FileText,
  Languages,
  Lightbulb,
  ListChecks,
  ListTree,
  MessageSquareText,
  Newspaper,
  PenLine,
  SpellCheck2,
  Wand2,
} from "lucide-react";

/** Action id sent to the server. Any string; the server accepts ids in its own prompt map. */
export type AskAIActionId = string;

export interface AskAIAction {
  id: AskAIActionId;
  label: string;
  icon: LucideIcon;
  /** Menu heading. Actions that share a group stay together, in list order. */
  group: string;
  /** Shown when text is selected. Generate actions set this false. */
  needsSelection: boolean;
  /** Choices expanded into one menu row each. Sent as `param` on the request. */
  params?: readonly string[];
  /**
   * When true, the result replaces the selection. Defaults to `needsSelection`.
   * Review actions set this false so the result is inserted below.
   */
  rewrites?: boolean;
  /** Send the whole document as `text` instead of the selection. */
  usesDocument?: boolean;
  /** Preview the rewrite as a word diff. */
  diff?: boolean;
  /** Generate actions get a slash item unless this is false. */
  slash?: boolean;
}

/** One row in the Ask AI menu, after `params` have been expanded. */
export interface AskAIMenuEntry {
  id: string;
  label: string;
  icon: LucideIcon;
  param?: string;
  needsSelection: boolean;
  rewrites: boolean;
}

export interface AskAIActionGroup {
  id: string;
  title: string;
  items: AskAIMenuEntry[];
}

export const ASK_AI_TONE_OPTIONS = [
  "Professional",
  "Casual",
  "Straightforward",
  "Confident",
  "Friendly",
];

export const ASK_AI_LANGUAGE_OPTIONS = [
  "English",
  "Spanish",
  "French",
  "German",
  "Hindi",
  "Japanese",
  "Chinese",
];

/** Built-in actions. Pass a replacement list to `AskAI` and `aiSlashItems`. */
export const ASK_AI_ACTIONS: AskAIAction[] = [
  { id: "improve", label: "Improve writing", icon: Wand2, group: "Edit", needsSelection: true },
  { id: "fix-grammar", label: "Fix spelling & grammar", icon: SpellCheck2, group: "Edit", needsSelection: true, diff: true },
  { id: "longer", label: "Make longer", icon: ArrowUpWideNarrow, group: "Edit", needsSelection: true },
  { id: "shorter", label: "Make shorter", icon: ArrowDownWideNarrow, group: "Edit", needsSelection: true },
  { id: "simplify", label: "Simplify language", icon: Eraser, group: "Edit", needsSelection: true },
  {
    id: "tone",
    label: "Change tone",
    icon: MessageSquareText,
    group: "Change tone",
    needsSelection: true,
    params: ASK_AI_TONE_OPTIONS,
  },
  {
    id: "translate",
    label: "Translate",
    icon: Languages,
    group: "Translate",
    needsSelection: true,
    params: ASK_AI_LANGUAGE_OPTIONS,
  },
  { id: "explain", label: "Explain this", icon: FileText, group: "Review", needsSelection: true, rewrites: false },
  { id: "action-items", label: "Find action items", icon: ListChecks, group: "Review", needsSelection: true, rewrites: false },
  { id: "summarize", label: "Summarize", icon: FileText, group: "Review", needsSelection: true, rewrites: false },
  { id: "continue", label: "Continue writing", icon: PenLine, group: "Generate", needsSelection: false },
  {
    id: "summarize-document",
    label: "Summarize document",
    icon: FileText,
    group: "Generate",
    needsSelection: false,
    usesDocument: true,
    slash: false,
  },
  { id: "brainstorm", label: "Brainstorm ideas", icon: Lightbulb, group: "Generate", needsSelection: false },
  { id: "outline", label: "Outline", icon: ListTree, group: "Generate", needsSelection: false },
  { id: "blog-post", label: "Blog post", icon: Newspaper, group: "Generate", needsSelection: false },
];

export function actionRewrites(action: Pick<AskAIAction, "needsSelection" | "rewrites">): boolean {
  return action.rewrites ?? action.needsSelection;
}

/** Selection text, or the whole document when the action says so. */
export function textForAction(
  action: Pick<AskAIAction, "usesDocument"> | undefined,
  selected: string,
  documentText: string,
): string | undefined {
  if (action?.usesDocument) return documentText || undefined;
  return selected || undefined;
}

/**
 * Groups `actions` for the menu. `needsSelection` selects the selection menu
 * or the generate menu. With `messages`, titles and labels are translated
 * (`ai.groups`, `ai.actions`, `ai.params`); params are still sent in English.
 */
export function groupAskAIActions(
  actions: readonly AskAIAction[],
  needsSelection: boolean,
  messages?: Messages,
): AskAIActionGroup[] {
  const groups: AskAIActionGroup[] = [];
  const byTitle = new Map<string, AskAIActionGroup>();

  for (const action of actions) {
    if (action.needsSelection !== needsSelection) continue;
    let group = byTitle.get(action.group);
    if (!group) {
      group = { id: action.group, title: messages?.ai.groups[action.group] ?? action.group, items: [] };
      byTitle.set(action.group, group);
      groups.push(group);
    }
    const rewrites = actionRewrites(action);
    const params = action.params?.length ? action.params : [undefined];
    for (const param of params) {
      group.items.push({
        id: action.id,
        label: param ? (messages?.ai.params[param] ?? param) : (messages?.ai.actions[action.id] ?? action.label),
        icon: action.icon,
        param,
        needsSelection: action.needsSelection,
        rewrites,
      });
    }
  }

  return groups;
}
