import { Extension, mergeAttributes } from "@tiptap/core";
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
import {
  EMOJI_ITEMS,
  applySkinTone,
  emojiMenuItems,
  emojiSettings,
  loadEmojiDataset,
  rememberEmoji,
  setSkinTone,
  skinTone,
  type EmojiItem,
} from "../../../lib/emoji";
import { suggestionRenderer } from "../suggestionList";
import { getMessages } from "../../../editor-core/i18n/I18n";
import { mentionColor } from "../../../lib/mentionColor";

export { mentionColor } from "../../../lib/mentionColor";
export type { MentionColor } from "../../../lib/mentionColor";

export interface MentionItem {
  id: string;
  label: string;
}

export type FetchMentions = (query: string) => MentionItem[] | Promise<MentionItem[]>;

export interface MentionExtensionsOptions {
  fetchMentions: FetchMentions;
  /** Label in the suggestion list. Defaults to the item's label. */
  renderItem?: (item: MentionItem) => string;
  /** Character that opens the list. Defaults to `@`. */
  trigger?: string;
}

export function mentionLabel(item: MentionItem, renderItem?: (item: MentionItem) => string) {
  return renderItem ? renderItem(item) : item.label;
}

let warnedMissingFetchMentions = false;

/** Once per process, outside production. A JS caller can omit the function and otherwise get no suggestions. */
export function warnMissingFetchMentions(fetchMentions: FetchMentions | undefined) {
  if (fetchMentions || process.env.NODE_ENV === "production" || warnedMissingFetchMentions) return;
  warnedMissingFetchMentions = true;
  console.warn("mentions() requires fetchMentions.");
}

function emptyFetchMentions(): MentionItem[] {
  warnMissingFetchMentions(undefined);
  return [];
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

const MentionNode = Mention.extend({
  renderMarkdown(node) {
    const label = node.attrs?.label || node.attrs?.id || "";
    return `@${label}`;
  },
});

function allowOutsideCode({ state, range }: { state: Editor["state"]; range: { from: number } }) {
  return !state.doc.resolve(range.from).parent.type.spec.code;
}

export function createMentionExtensions({ fetchMentions, renderItem, trigger = "@" }: MentionExtensionsOptions) {
  warnMissingFetchMentions(fetchMentions);
  const resolveMentions = fetchMentions ?? emptyFetchMentions;
  let mentionLoads = 0;
  const mention = MentionNode.configure({
    HTMLAttributes: { class: "mention" },
    renderHTML({ options, node, suggestion }) {
      const id = typeof node.attrs.id === "string" && node.attrs.id ? node.attrs.id : String(node.attrs.label ?? "");
      return [
        "span",
        mergeAttributes(options.HTMLAttributes, { "data-color": mentionColor(id) }),
        `${suggestion?.char ?? "@"}${node.attrs.label ?? node.attrs.id}`,
      ];
    },
    suggestion: {
      pluginKey: new PluginKey("mentionSuggestion"),
      char: trigger,
      allow: allowOutsideCode,
      items: async ({ query }) => {
        mentionLoads += 1;
        try {
          return (await resolveMentions(query)).slice(0, 8);
        } finally {
          mentionLoads -= 1;
        }
      },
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
      render: suggestionRenderer<MentionItem>((item) => mentionLabel(item, renderItem), undefined, {
        userData: true,
        listLabel: (messages) => messages.mention.list,
        color: (item) => mentionColor(item.id),
        isLoading: () => mentionLoads > 0,
      }),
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
          initialItems: EMOJI_ITEMS.slice(0, 8),
          items: ({ query, editor }) => {
            const settings = emojiSettings(editor);
            return loadEmojiDataset(settings.data).then((items) =>
              emojiMenuItems(query, getMessages(editor).emoji.names, items, { recent: settings.recent }),
            );
          },
          command: ({ editor, range, props }) => {
            if (props.heading || !props.emoji) return;
            if (emojiSettings(editor).recent) rememberEmoji(props.emoji);
            editor.chain().focus().insertContentAt(range, `${props.emoji} `).run();
          },
          render: suggestionRenderer<EmojiItem>(
            (item, messages) =>
              item.heading
                ? (messages.emoji.groups[item.category ?? ""] ?? item.label)
                : (messages.emoji.names[item.id] ?? item.label),
            (messages) => messages.emoji.noResults,
            {
              // Unicode names are a catalog, not message strings. Category headings are.
              userData: true,
              listLabel: (messages) => messages.emoji.list,
              paint: (item, tone, messages) =>
                item.heading
                  ? (messages.emoji.groups[item.category ?? ""] ?? item.label)
                  : `${applySkinTone(item.emoji, tone, item.skin)} ${messages.emoji.names[item.id] ?? item.label}`,
              glyph: (item, tone) => applySkinTone(item.emoji, tone, item.skin),
              tones: (messages) => ({
                label: messages.emoji.skinTone,
                selected: skinTone(),
                onSelect: setSkinTone,
                options: (["default", "light", "mediumLight", "medium", "mediumDark", "dark"] as const).map((id, index) => ({
                  label: messages.emoji.skinTones[id],
                  glyph: applySkinTone("👋", index, true),
                })),
              }),
            },
          ),
        }),
      ];
    },
  });

  return [mention, emoji];
}

export const mentionExtensions = createMentionExtensions({ fetchMentions: emptyFetchMentions });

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
      const label = block.node.textContent.trim() || "Someone";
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

export function mentionSlashCategory(trigger = "@"): SlashCategory {
  return {
    id: SLASH_CATEGORY_ADVANCED,
    title: "Advanced",
    order: SLASH_CATEGORY_ORDER[SLASH_CATEGORY_ADVANCED],
    items: [
      {
        id: "mention",
        type: "mention",
        label: "Mention",
        description: `Mention someone with ${trigger}`,
        keywords: ["mention", "person", "at", "advanced"],
        icon: AtSign,
        category: SLASH_CATEGORY_ADVANCED,
        command: (editor, range) => {
          editor.chain().focus().insertContentAt(range, trigger).run();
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
}

export const MENTION_SLASH_CATEGORY: SlashCategory = mentionSlashCategory();
