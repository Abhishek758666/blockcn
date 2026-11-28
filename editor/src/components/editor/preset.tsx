import { createElement, type ReactNode } from "react";
import { AskAI as AskAIExtension } from "../../editor-core/ai/AskAIExtension";
import {
  createBlockcnEditor as assembleEditor,
  defineAddon,
  type BlockcnAddon,
  type CreateBlockcnEditorOptions,
} from "../../editor-core/addon";
import { columnsSlashCategory, createColumnsExtensions, type ColumnsOptions } from "./addons/columns";
import { columnsSerializers } from "./addons/columnsSerialize";
import { createMathExtensions, MATH_SLASH_CATEGORY, type MathOptions } from "./addons/math";
import { mathSerializers } from "./addons/mathSerialize";
import {
  createMentionExtensions,
  mentionSlashCategory,
  warnMissingFetchMentions,
  type FetchMentions,
  type MentionExtensionsOptions,
} from "./addons/mentions";
import { EmojiPicker, type EmojiOptions } from "../../lib/emoji";
import { createTocExtensions, TOC_SLASH_CATEGORY, type TocOptions } from "./addons/toc";
import { createCommentExtensions } from "./comments/comments";
import type { CommentsOptions } from "./comments/commentExtension";
import { CommentsLayer } from "./comments/CommentsLayer";
import { HistoryPanel } from "./versions/HistoryPanel";
import { createVersionExtensions, type VersionsOptions } from "./versions/versions";
import { SuggestionModeToggle } from "./suggestions/SuggestionModeToggle";
import { createSuggestionExtensions, type SuggestionsOptions } from "./suggestions/suggestionExtension";
import { tocSerializersFor } from "./addons/tocSerialize";
import { createLinkPreviewExtensions, type LinkPreviewOptions } from "./linkPreview/linkPreview";
import { LinkPreviewMenu } from "./linkPreview/LinkPreviewMenu";
import { linkPreviewSerializers } from "./linkPreview/serialize";
import {
  createFootnoteExtensions,
  FOOTNOTE_SLASH_CATEGORY,
  type FootnoteOptions,
} from "./footnotes/footnotes";
import { footnoteSerializers } from "./footnotes/serialize";
import { createPageExtensions, PAGE_SLASH_CATEGORY, warnMissingFetchPages, type PagesOptions } from "./pages/pages";
import { pageSerializers } from "./pages/serialize";
import { AskAI } from "./ai/AskAI";
import { AiAutocomplete } from "./ai/autocomplete";
import { AiCommentReply } from "./ai/commentReply";
import { aiSlashItems } from "./ai/aiSlashItems";
import type { AskAIAction } from "./ai/actions";
import type { AskAITransport } from "./ai/transport";
import { collectExcalidrawDrawings, excalidrawSerializers } from "./excalidraw/exportDrawings";
import { createExcalidrawExtensions, type ExcalidrawOptions } from "./excalidrawExtensions";
import { EXCALIDRAW_SLASH_CATEGORY } from "./excalidrawSlashItems";
import { createMediaExtensions, type MediaExtensionsOptions } from "./mediaExtensions";
import { mediaSerializers } from "./mediaSerialize";
import { MEDIA_SLASH_CATEGORY } from "./mediaSlashItems";
import { MediaToolbars } from "./MediaToolbars";
import { createTableExtensions, type TableOptions } from "./tableExtensions";
import { TABLE_SLASH_CATEGORY } from "./tableSlashItems";
import { TableHandleMenu } from "./TableHandleMenu";
import { calloutExtension, codeBlockExtension, toggleExtension } from "./blocks/coreBlocks";
import { reactSlashMenu } from "./slashReact";

export { defineAddon, type BlockcnAddon };
export type { ColumnsOptions, ExcalidrawOptions, MathOptions, TableOptions, TocOptions };

/** Core blocks, lists, code, and toggle, plus table, plus any add-ons you pass. */
export function createBlockcnEditor(
  options: Omit<CreateBlockcnEditorOptions<ReactNode>, "table"> = {},
) {
  return assembleEditor<ReactNode>({
    slashRender: reactSlashMenu,
    blockViews: {
      codeBlock: codeBlockExtension,
      callout: calloutExtension,
      toggle: toggleExtension,
    },
    ...options,
    table: options.preset === "core" ? undefined : table(),
  });
}

function addon(config: Parameters<typeof defineAddon<ReactNode>>[0]) {
  return defineAddon<ReactNode>(config);
}

export function table(options?: TableOptions): BlockcnAddon<ReactNode> {
  return addon({
    id: "table",
    extensions: createTableExtensions(options),
    slash: TABLE_SLASH_CATEGORY,
    chrome: createElement(TableHandleMenu),
  });
}

export function media(options?: MediaExtensionsOptions): BlockcnAddon<ReactNode> {
  return addon({
    id: "media",
    extensions: createMediaExtensions(options),
    slash: MEDIA_SLASH_CATEGORY,
    chrome: createElement(MediaToolbars),
    serializers: mediaSerializers,
  });
}

export function excalidraw(options?: ExcalidrawOptions): BlockcnAddon<ReactNode> {
  return addon({
    id: "excalidraw",
    extensions: createExcalidrawExtensions(options),
    slash: EXCALIDRAW_SLASH_CATEGORY,
    serializers: excalidrawSerializers,
    collectDrawings: collectExcalidrawDrawings,
  });
}

export interface AiOptions {
  /** POST endpoint for the default transport. Ignored when `transport` is set. */
  endpoint?: string;
  /** Wins over `endpoint`. */
  transport?: AskAITransport;
  /** Replaces the built-in action list, including its slash items. */
  actions?: readonly AskAIAction[];
  /** Sent on every request as `systemPrompt`. */
  systemPrompt?: string;
  /**
   * Ghost-text autocomplete after a pause. Off unless set. `true` uses the
   * same transport as the panel. Tab accepts, Escape dismisses.
   */
  autocomplete?: boolean | { debounceMs?: number };
}

export function ai(options?: AiOptions): BlockcnAddon<ReactNode> {
  const autocomplete = options?.autocomplete;
  return addon({
    id: "ai",
    extensions: [
      AskAIExtension,
      AiCommentReply.configure({
        transport: options?.transport ?? null,
        endpoint: options?.endpoint ?? "/api/ai",
      }),
      ...(autocomplete
        ? [
            AiAutocomplete.configure({
              transport: options?.transport ?? null,
              endpoint: options?.endpoint ?? "/api/ai",
              ...(autocomplete !== true && typeof autocomplete.debounceMs === "number"
                ? { debounceMs: autocomplete.debounceMs }
                : {}),
            }),
          ]
        : []),
    ],
    slash: aiSlashItems(options?.actions),
    chrome: createElement(AskAI, {
      transport: options?.transport,
      endpoint: options?.transport ? undefined : options?.endpoint,
      actions: options?.actions,
      systemPrompt: options?.systemPrompt,
    }),
  });
}

export function columns(options?: ColumnsOptions): BlockcnAddon<ReactNode> {
  return addon({
    id: "columns",
    extensions: createColumnsExtensions(options),
    slash: columnsSlashCategory(options),
    serializers: columnsSerializers,
  });
}

export function math(options?: MathOptions): BlockcnAddon<ReactNode> {
  return addon({
    id: "math",
    extensions: createMathExtensions(options),
    slash: MATH_SLASH_CATEGORY,
    serializers: mathSerializers,
  });
}

export type MentionOptions = MentionExtensionsOptions;

export type { EmojiOptions };

/** Custom emoji data and whether the picker remembers recent picks. */
export function emoji(options: EmojiOptions = {}): BlockcnAddon<ReactNode> {
  return addon({
    id: "emoji",
    extensions: [EmojiPicker.configure(options)],
  });
}

export function mentions(options: MentionOptions): BlockcnAddon<ReactNode> {
  warnMissingFetchMentions(options?.fetchMentions);
  const fetchMentions: FetchMentions = options?.fetchMentions ?? (() => []);
  return addon({
    id: "mentions",
    extensions: createMentionExtensions({
      fetchMentions,
      renderItem: options?.renderItem,
      trigger: options?.trigger,
    }),
    slash: mentionSlashCategory(options?.trigger),
  });
}

export function toc(options?: TocOptions): BlockcnAddon<ReactNode> {
  return addon({
    id: "toc",
    extensions: createTocExtensions(options),
    slash: TOC_SLASH_CATEGORY,
    serializers: tocSerializersFor(options?.levels),
  });
}

export interface CommentsAddonOptions extends CommentsOptions {
  /**
   * Mount the composer and thread popover as add-on chrome (inside
   * `Editor.Chrome`, which hides while read-only). Pass `false` and render
   * `<CommentsLayer />` yourself to show threads to read-only viewers.
   */
  chrome?: boolean;
}

export function comments(options: CommentsAddonOptions): BlockcnAddon<ReactNode> {
  const { chrome = true, ...rest } = options;
  return addon({
    id: "comments",
    extensions: createCommentExtensions(rest),
    chrome: chrome ? createElement(CommentsLayer) : undefined,
  });
}

export interface VersionsAddonOptions extends VersionsOptions {
  /**
   * Mount the history button as add-on chrome (inside `Editor.Chrome`, which
   * hides while read-only). Pass `false` and render `<HistoryPanel />`
   * yourself so viewers can still open history.
   */
  chrome?: boolean;
}

export function versions(options: VersionsAddonOptions): BlockcnAddon<ReactNode> {
  const { chrome = true, ...rest } = options;
  return addon({
    id: "versions",
    extensions: createVersionExtensions(rest),
    chrome: chrome ? createElement(HistoryPanel) : undefined,
  });
}

export interface SuggestionsAddonOptions extends SuggestionsOptions {
  /**
   * Mount the mode toggle as add-on chrome (inside `Editor.Chrome`, which
   * hides while read-only). Pass `false` and render `<SuggestionModeToggle />`
   * yourself to keep it available while viewing.
   */
  chrome?: boolean;
}

export function suggestions(options: SuggestionsAddonOptions): BlockcnAddon<ReactNode> {
  const { chrome = true, ...rest } = options;
  return addon({
    id: "suggestions",
    extensions: createSuggestionExtensions(rest),
    chrome: chrome ? createElement(SuggestionModeToggle) : undefined,
  });
}

export type { LinkPreviewOptions };

/** Paste menu for a lone URL. `fetchMetadata` is the app's unfurl function. */
export function linkPreview(options: LinkPreviewOptions = {}): BlockcnAddon<ReactNode> {
  return addon({
    id: "linkPreview",
    extensions: createLinkPreviewExtensions(options),
    chrome: createElement(LinkPreviewMenu),
    serializers: linkPreviewSerializers,
  });
}

export type { FootnoteOptions };

/**
 * Footnote references and a list at the end of the document.
 * Pass `slash: false` to leave the slash menu unchanged.
 */
export function footnotes(options: FootnoteOptions & { slash?: boolean } = {}): BlockcnAddon<ReactNode> {
  const { slash = true, ...rest } = options;
  return addon({
    id: "footnotes",
    extensions: createFootnoteExtensions(rest),
    slash: slash ? FOOTNOTE_SLASH_CATEGORY : undefined,
    serializers: footnoteSerializers,
  });
}

export type { PagesOptions };

/**
 * Links to other pages. The app owns the page tree and routing.
 * Pass `slash: false` to leave the slash menu unchanged. `[[` still opens the list.
 */
export function pages(options: PagesOptions & { slash?: boolean }): BlockcnAddon<ReactNode> {
  const { slash = true, ...rest } = options;
  warnMissingFetchPages(rest.fetchPages);
  return addon({
    id: "pages",
    extensions: createPageExtensions(rest),
    slash: slash ? PAGE_SLASH_CATEGORY : undefined,
    serializers: pageSerializers,
  });
}
