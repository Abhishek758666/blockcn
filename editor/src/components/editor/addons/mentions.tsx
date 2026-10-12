import { Extension } from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import Mention from "@tiptap/extension-mention";
import Suggestion from "@tiptap/suggestion";
import { AtSign, Smile } from "lucide-react";
import type { Editor } from "@tiptap/core";
import type { TopLevelBlock, TurnIntoItem } from "../../../editor-core/commands/blockCommands";
import {
  SLASH_CATEGORY_ADVANCED,
  SLASH_CATEGORY_ORDER,
  type SlashCategory,
} from "../../../editor-core/slash/items";
import { filterEmoji, type EmojiItem } from "../../../lib/emoji";
import { suggestionRenderer } from "../suggestionList";
import { getMessages } from "../../../editor-core/i18n/I18n";

export interface MentionItem {
  id: string;
  label: string;
}

export type FetchMentions = (query: string) => MentionItem[] | Promise<MentionItem[]>;

const DEMO_MENTIONS: MentionItem[] = [
  { id: "ada", label: "Ada Lovelace" },
  { id: "grace", label: "Grace Hopper" },
  { id: "katherine", label: "Katherine Johnson" },
  { id: "alan", label: "Alan Turing" },
];

export function defaultFetchMentions(query: string): MentionItem[] {
  const q = query.trim().toLowerCase();
  return DEMO_MENTIONS.filter(
    (item) => !q || item.label.toLowerCase().includes(q) || item.id.includes(q),
  );
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    mentionInsert: {
      insertMention: (item: MentionItem) => ReturnType;
    };
    emojiInsert: {
      insertEmoji: (emoji: string) => ReturnType;
    };
  }
}

export interface MentionExtensionsOptions {
  fetchMentions?: FetchMentions;
}

const MentionNode = Mention.extend({
  renderMarkdown(node) {
    const label = node.attrs?.label || node.attrs?.id || "";
    return `@${label}`;
  },
});

function allowOutsideCode({ state, range }: { state: Editor["state"]; range: { from: number } }) {
  return !state.doc.resolve(range.from).parent.type.spec.code;
}

export function createMentionExtensions({ fetchMentions = defaultFetchMentions }: MentionExtensionsOptions = {}) {
  const mention = MentionNode.configure({
    HTMLAttributes: { class: "mention" },
    suggestion: {
      pluginKey: new PluginKey("mentionSuggestion"),
      char: "@",
      allow: allowOutsideCode,
      items: async ({ query }) => (await fetchMentions(query)).slice(0, 8),
      command: ({ editor, range, props }) => {
        editor
          .chain()
          .focus()
          .insertContentAt(range, [
            { type: "mention", attrs: { id: props.id, label: props.label } },
            { type: "text", text: " " },
          ])
          .run();
      },
      render: suggestionRenderer<MentionItem>((item) => item.label, undefined, { userData: true }),
    },
  }).extend({
    addCommands() {
      return {
        ...this.parent?.(),
        insertMention:
          (item) =>
          ({ commands }) =>
            commands.insertContent({ type: "mention", attrs: { id: item.id, label: item.label } }),
      };
    },
    onCreate() {
      this.editor.commands.registerTurnInto?.(MENTION_TURN_INTO);
    },
  });

  const emoji = Extension.create({
    name: "emojiSuggestion",

    addCommands() {
      return {
        insertEmoji:
          (emojiChar) =>
          ({ commands }) =>
            commands.insertContent(emojiChar),
      };
    },

    addProseMirrorPlugins() {
      return [
        Suggestion<EmojiItem, EmojiItem>({
          pluginKey: new PluginKey("emojiSuggestion"),
          editor: this.editor,
          char: ":",
          allow: ({ state, range }) => !state.doc.resolve(range.from).parent.type.spec.code,
          items: ({ query, editor }) => filterEmoji(query, getMessages(editor).emoji.names).slice(0, 8),
          command: ({ editor, range, props }) => {
            editor.chain().focus().insertContentAt(range, `${props.emoji} `).run();
          },
          render: suggestionRenderer<EmojiItem>(
            (item, messages) => `${item.emoji} ${messages.emoji.names[item.id] ?? item.label}`,
            (messages) => messages.emoji.noResults,
          ),
        }),
      ];
    },
  });

  return [mention, emoji];
}

export const mentionExtensions = createMentionExtensions();

const MENTION_TURN_INTO: TurnIntoItem[] = [
  {
    id: "mention",
    label: "Mention",
    icon: AtSign,
    isActive: (editor) => editor.isActive("mention"),
    // The block is replaced by one mention of its text, so only a plain text paragraph qualifies.
    canApply: (_editor, block) =>
      block.node.type.name === "paragraph" && block.node.content.content.every((child) => child.isText),
    apply(editor: Editor, block: TopLevelBlock) {
      if (block.node.type.name !== "paragraph" || !block.node.content.content.every((child) => child.isText)) return;
      const label = block.node.textContent.trim() || "Ada Lovelace";
      editor
        .chain()
        .focus()
        .insertContentAt(
          { from: block.pos, to: block.end },
          {
            type: "paragraph",
            content: [{ type: "mention", attrs: { id: label.toLowerCase().replace(/\s+/g, "-"), label } }],
          },
        )
        .run();
    },
  },
];

export const MENTION_SLASH_CATEGORY: SlashCategory = {
  id: SLASH_CATEGORY_ADVANCED,
  title: "Advanced",
  order: SLASH_CATEGORY_ORDER[SLASH_CATEGORY_ADVANCED],
  items: [
    {
      id: "mention",
      type: "mention",
      label: "Mention",
      description: "Mention someone with @",
      keywords: ["mention", "person", "at", "advanced"],
      icon: AtSign,
      category: SLASH_CATEGORY_ADVANCED,
      command: (editor, range) => {
        editor.chain().focus().insertContentAt(range, "@").run();
      },
    },
    {
      id: "emoji",
      type: null,
      label: "Emoji",
      description: "Insert an emoji with :",
      keywords: ["emoji", "emoticon", "advanced"],
      icon: Smile,
      category: SLASH_CATEGORY_ADVANCED,
      command: (editor, range) => {
        editor.chain().focus().insertContentAt(range, ":").run();
      },
    },
  ],
};
