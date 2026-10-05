import { Sparkles } from "lucide-react";
import type { SlashCategory } from "@/editor-core/slash/items";

/** Slash menu entry contributed by ai-menu — merge into `createEditorExtensions({ slashCategories })`. */
export const AI_SLASH_CATEGORY: SlashCategory = {
  id: "ai",
  title: "AI",
  items: [
    {
      id: "ask-ai",
      type: null,
      label: "Ask AI",
      description: "Write, brainstorm, or continue with AI",
      keywords: ["ai", "assistant", "generate", "write", "continue"],
      icon: Sparkles,
      category: "ai",
      command: (editor, range) => {
        editor.chain().focus().deleteRange(range).run();
        editor.commands.openAskAI({ mode: "block" });
      },
    },
  ],
};
