import type { LucideIcon } from "lucide-react";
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

/** Identifies which server-side prompt template to run. `param` carries the tone/language variant for "tone" and "translate". */
export type AskAIActionId =
  | "improve"
  | "fix-grammar"
  | "shorter"
  | "longer"
  | "simplify"
  | "tone"
  | "translate"
  | "explain"
  | "action-items"
  | "summarize"
  | "continue"
  | "brainstorm"
  | "outline"
  | "blog-post"
  | "custom";

export interface AskAIAction {
  id: AskAIActionId;
  label: string;
  icon: LucideIcon;
  param?: string;
}

export interface AskAIActionGroup {
  id: string;
  title: string;
  items: AskAIAction[];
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

/** Shown when there's a text selection to act on — mirrors Notion's selection "Ask AI" menu. */
export const ASK_AI_SELECTION_GROUPS: AskAIActionGroup[] = [
  {
    id: "edit",
    title: "Edit",
    items: [
      { id: "improve", label: "Improve writing", icon: Wand2 },
      { id: "fix-grammar", label: "Fix spelling & grammar", icon: SpellCheck2 },
      { id: "longer", label: "Make longer", icon: ArrowUpWideNarrow },
      { id: "shorter", label: "Make shorter", icon: ArrowDownWideNarrow },
      { id: "simplify", label: "Simplify language", icon: Eraser },
    ],
  },
  {
    id: "tone",
    title: "Change tone",
    items: ASK_AI_TONE_OPTIONS.map((tone) => ({
      id: "tone" as const,
      label: tone,
      icon: MessageSquareText,
      param: tone,
    })),
  },
  {
    id: "translate",
    title: "Translate",
    items: ASK_AI_LANGUAGE_OPTIONS.map((language) => ({
      id: "translate" as const,
      label: language,
      icon: Languages,
      param: language,
    })),
  },
  {
    id: "review",
    title: "Review",
    items: [
      { id: "explain", label: "Explain this", icon: FileText },
      { id: "action-items", label: "Find action items", icon: ListChecks },
      { id: "summarize", label: "Summarize", icon: FileText },
    ],
  },
];

/** Shown on an empty block or via the "/ai" slash command — generates new content instead of transforming a selection. */
export const ASK_AI_GENERATE_GROUP: AskAIActionGroup = {
  id: "generate",
  title: "Generate",
  items: [
    { id: "continue", label: "Continue writing", icon: PenLine },
    { id: "brainstorm", label: "Brainstorm ideas", icon: Lightbulb },
    { id: "outline", label: "Outline", icon: ListTree },
    { id: "blog-post", label: "Blog post", icon: Newspaper },
  ],
};

/**
 * Selection actions whose result is a rewrite of the selected text, so the
 * pending output is previewed (and accepted) as a replacement. Everything
 * else — Explain, Summarize, Find action items — is previewed as new content
 * below the selection.
 */
export const ASK_AI_REWRITE_ACTIONS: ReadonlySet<AskAIActionId> = new Set<AskAIActionId>([
  "improve",
  "fix-grammar",
  "shorter",
  "longer",
  "simplify",
  "tone",
  "translate",
  "custom",
]);
