import { Sparkles } from "lucide-react";
import { ASK_AI_ACTIONS, type AskAIAction } from "@/components/editor/ai/actions";
import {
  SLASH_CATEGORY_AI,
  SLASH_CATEGORY_ORDER,
  type SlashCategory,
  type SlashItem,
} from "@/editor-core/slash/items";

function askAIItem(): SlashItem {
  return {
    id: "ask-ai",
    type: null,
    label: "Ask AI",
    description: "Write, brainstorm, or continue with AI",
    keywords: ["ai", "assistant", "generate", "write", "continue"],
    icon: Sparkles,
    category: SLASH_CATEGORY_AI,
    command: (editor, range) => {
      editor.chain().focus().deleteRange(range).run();
      editor.commands.openAskAI({ mode: "block" });
    },
  };
}

function generateSlashItem(action: AskAIAction, param?: string): SlashItem {
  return {
    id: param ? `ask-ai-${action.id}-${param}` : `ask-ai-${action.id}`,
    type: null,
    label: param ? `${action.label}: ${param}` : action.label,
    description: "Generate with AI",
    keywords: ["ai", action.id, action.label.toLowerCase(), ...(param ? [param.toLowerCase()] : [])],
    icon: action.icon,
    category: SLASH_CATEGORY_AI,
    command: (editor, range) => {
      editor.chain().focus().deleteRange(range).run();
      editor.commands.openAskAI({ mode: "block", actionId: action.id, param });
    },
  };
}

/**
 * Slash category for Ask AI. Generate actions (`needsSelection: false`) each
 * get an item that runs that action. Selection actions stay in the panel.
 */
export function aiSlashItems(actions: readonly AskAIAction[] = ASK_AI_ACTIONS): SlashCategory {
  const generate = actions.filter((action) => !action.needsSelection);
  return {
    id: SLASH_CATEGORY_AI,
    title: "AI",
    order: SLASH_CATEGORY_ORDER[SLASH_CATEGORY_AI],
    items: [
      askAIItem(),
      ...generate.flatMap((action) =>
        action.params?.length
          ? action.params.map((param) => generateSlashItem(action, param))
          : [generateSlashItem(action)],
      ),
    ],
  };
}

/** Slash menu entry contributed by ai-menu — merge into `createEditorExtensions({ slashCategories })`. */
export const AI_SLASH_CATEGORY: SlashCategory = aiSlashItems();
