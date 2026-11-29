import { Extension, type Editor } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { NOT_AN_EDIT_META } from "../../../editor-core/changeMeta";
import { allowedEmbedSrc } from "../../../lib/mediaUrl";
import { emptyMetadata, loneUrl, type FetchMetadata, type LinkMetadata } from "./metadata";

export type LinkPreviewChoice = "link" | "mention" | "bookmark" | "embed";

export interface LinkPrompt {
  url: string;
  from: number;
  to: number;
}

const prompts = new WeakMap<Editor, LinkPrompt | null>();
const listeners = new WeakMap<Editor, Set<() => void>>();
const pending = new WeakMap<Editor, boolean>();
const METADATA_TIMEOUT_MS = 5000;
const LINK_METADATA_TIMEOUT = Symbol("link-metadata-timeout");

export const linkPreviewKey = new PluginKey("linkPreview");

export function linkPrompt(editor: Editor): LinkPrompt | null {
  return prompts.get(editor) ?? null;
}

export function subscribeLinkPrompt(editor: Editor, listener: () => void): () => void {
  const set = listeners.get(editor) ?? new Set();
  set.add(listener);
  listeners.set(editor, set);
  return () => set.delete(listener);
}

type Mapping = { map: (pos: number, bias?: number) => number };

/** Where the pasted URL goes after these changes. A caret stays a caret (after text inserted right there). */
function mapRange(range: { from: number; to: number }, mappings: readonly Mapping[]): { from: number; to: number } {
  let { from, to } = range;
  for (const mapping of mappings) {
    from = mapping.map(from, 1);
    to = Math.max(from, mapping.map(to, -1));
  }
  return { from, to };
}

export function setLinkPrompt(editor: Editor, prompt: LinkPrompt | null) {
  prompts.set(editor, prompt);
  listeners.get(editor)?.forEach((listener) => listener());
}

function fetchMetadataOf(editor: Editor): FetchMetadata | undefined {
  const extension = editor.extensionManager.extensions.find((item) => item.name === "linkPreview");
  return (extension?.options as { fetchMetadata?: FetchMetadata } | undefined)?.fetchMetadata;
}

/** Embed is offered when this URL's host is on the installed embed frame's allowlist. */
export function embeddable(editor: Editor, url: string): boolean {
  if (!editor.schema.nodes.embedFrame) return false;
  const extension = editor.extensionManager.extensions.find((item) => item.name === "embedFrame");
  const allowlist = (extension?.options as { allowlist?: string[] } | undefined)?.allowlist ?? [];
  return allowedEmbedSrc(url, allowlist) != null;
}

async function loadMetadata(editor: Editor, url: string): Promise<LinkMetadata | typeof LINK_METADATA_TIMEOUT> {
  const fallback = emptyMetadata(url);
  const fetchMetadata = fetchMetadataOf(editor);
  if (!fetchMetadata) return fallback;
  try {
    const meta = await Promise.race<Partial<LinkMetadata> | typeof LINK_METADATA_TIMEOUT>([
      Promise.resolve(fetchMetadata(url)),
      new Promise((resolve) => {
        setTimeout(() => resolve(LINK_METADATA_TIMEOUT), METADATA_TIMEOUT_MS);
      }),
    ]);
    if (meta === LINK_METADATA_TIMEOUT) return LINK_METADATA_TIMEOUT;
    return {
      url,
      title: meta.title || fallback.title,
      description: meta.description ?? fallback.description,
      image: meta.image ?? fallback.image,
      favicon: meta.favicon ?? fallback.favicon,
      siteName: meta.siteName ?? fallback.siteName,
    };
  } catch {
    return fallback;
  }
}

function insertChoice(editor: Editor, kind: LinkPreviewChoice, url: string, meta: LinkMetadata | null, range: { from: number; to: number }) {
  const chain = editor.chain().focus();
  if (kind === "link") {
    chain
      .insertContentAt(range, { type: "text", text: url, marks: [{ type: "link", attrs: { href: url } }] })
      .run();
    return;
  }
  if (kind === "mention") {
    chain
      .insertContentAt(range, {
        type: "linkMention",
        attrs: { url, title: meta?.title || url, favicon: meta?.favicon || "" },
      })
      .run();
    return;
  }
  if (kind === "bookmark") {
    chain
      .insertContentAt(range, {
        type: "bookmark",
        attrs: {
          url,
          title: meta?.title || url,
          description: meta?.description || "",
          image: meta?.image || "",
        },
      })
      .run();
    return;
  }
  chain.insertContentAt(range, { type: "embedFrame", attrs: { src: url } }).run();
}

/** Inserts the chosen form. Mention and bookmark wait for metadata first, so undo removes the whole block. */
export async function chooseLinkPreview(editor: Editor, kind: LinkPreviewChoice) {
  const prompt = linkPrompt(editor);
  if (!prompt || pending.get(editor)) return;
  pending.set(editor, true);
  const url = prompt.url;
  let range = { from: prompt.from, to: prompt.to };
  const follow = ({ transaction }: { transaction: { mapping: Mapping } }) => {
    range = mapRange(range, [transaction.mapping]);
  };
  editor.on("transaction", follow);
  setLinkPrompt(editor, null);
  try {
    const meta = kind === "mention" || kind === "bookmark" ? await loadMetadata(editor, url) : null;
    if (editor.isDestroyed) return;
    insertChoice(editor, meta === LINK_METADATA_TIMEOUT ? "link" : kind, url, meta === LINK_METADATA_TIMEOUT ? null : meta, range);
  } finally {
    editor.off("transaction", follow);
    pending.set(editor, false);
  }
}

/** Escape keeps the paste as a plain link. */
export function dismissLinkPreview(editor: Editor) {
  const prompt = linkPrompt(editor);
  if (!prompt) return;
  setLinkPrompt(editor, null);
  insertChoice(editor, "link", prompt.url, null, { from: prompt.from, to: prompt.to });
}

export interface LinkPreviewOptions {
  fetchMetadata?: FetchMetadata;
}

/** Asks what to do with a pasted URL, and drops the question if the document changes first. */
export const LinkPreview = Extension.create<LinkPreviewOptions>({
  name: "linkPreview",

  addOptions() {
    return { fetchMetadata: undefined };
  },

  addProseMirrorPlugins() {
    const editor = this.editor;
    return [
      new Plugin({
        key: linkPreviewKey,
        priority: 1000,
        props: {
          handlePaste(_view, event) {
            const url = loneUrl(event.clipboardData?.getData("text/plain") ?? "");
            if (!url || !editor.isEditable) return false;
            event.preventDefault();
            setLinkPrompt(editor, { url, from: editor.state.selection.from, to: editor.state.selection.to });
            return true;
          },
        },
        appendTransaction(transactions) {
          if (!linkPrompt(editor)) return null;
          // A remote edit or an upload heartbeat must not drop the question,
          // or the pasted URL is never inserted. A real local edit still does.
          // A plugin's own follow-up (the trailing paragraph added after a collaborator's
          // edit) is housekeeping too: ProseMirror marks it `appendedTransaction`.
          const userEdit = transactions.some((tr) => {
            if (!tr.docChanged || tr.getMeta("addToHistory") === false || tr.getMeta(NOT_AN_EDIT_META)) return false;
            if (tr.getMeta("appendedTransaction")) return false;
            const remote = tr.getMeta("y-sync$") as { isChangeOrigin?: boolean } | undefined;
            return !remote?.isChangeOrigin;
          });
          if (userEdit) {
            setLinkPrompt(editor, null);
            return null;
          }
          // The question stays open across a collaborator's edit, so the paste position follows it.
          // The range is not shown, so listeners are not notified.
          const prompt = linkPrompt(editor);
          if (prompt) prompts.set(editor, { ...prompt, ...mapRange(prompt, transactions.map((tr) => tr.mapping)) });
          return null;
        },
      }),
    ];
  },
});
