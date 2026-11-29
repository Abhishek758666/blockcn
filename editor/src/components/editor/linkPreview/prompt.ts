import { Extension, type Editor } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { NOT_AN_EDIT_META } from "../../../editor-core/changeMeta";
import { allowedEmbedSrc } from "../../../lib/mediaUrl";
import { emptyMetadata, loneUrl, type FetchMetadata, type LinkMetadata } from "./metadata";

export type LinkPreviewChoice = "link" | "mention" | "bookmark" | "embed";

export interface LinkPrompt {
  url: string;
}

const prompts = new WeakMap<Editor, LinkPrompt | null>();
const listeners = new WeakMap<Editor, Set<() => void>>();
const pending = new WeakMap<Editor, boolean>();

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

async function loadMetadata(editor: Editor, url: string): Promise<LinkMetadata> {
  const fallback = emptyMetadata(url);
  const fetchMetadata = fetchMetadataOf(editor);
  if (!fetchMetadata) return fallback;
  try {
    const meta = await fetchMetadata(url);
    return {
      ...fallback,
      ...meta,
      url,
      title: meta.title || fallback.title,
    };
  } catch {
    return fallback;
  }
}

function insertChoice(editor: Editor, kind: LinkPreviewChoice, url: string, meta: LinkMetadata | null) {
  const chain = editor.chain().focus();
  if (kind === "link") {
    chain
      .insertContent({ type: "text", text: url, marks: [{ type: "link", attrs: { href: url } }] })
      .run();
    return;
  }
  if (kind === "mention") {
    chain
      .insertContent({
        type: "linkMention",
        attrs: { url, title: meta?.title || url, favicon: meta?.favicon || "" },
      })
      .run();
    return;
  }
  if (kind === "bookmark") {
    chain
      .insertContent({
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
  chain.insertContent({ type: "embedFrame", attrs: { src: url } }).run();
}

/** Inserts the chosen form. Mention and bookmark wait for metadata first, so undo removes the whole block. */
export async function chooseLinkPreview(editor: Editor, kind: LinkPreviewChoice) {
  const prompt = linkPrompt(editor);
  if (!prompt || pending.get(editor)) return;
  pending.set(editor, true);
  const url = prompt.url;
  setLinkPrompt(editor, null);
  try {
    const meta = kind === "mention" || kind === "bookmark" ? await loadMetadata(editor, url) : null;
    insertChoice(editor, kind, url, meta);
  } finally {
    pending.set(editor, false);
  }
}

/** Escape keeps the paste as a plain link. */
export function dismissLinkPreview(editor: Editor) {
  const prompt = linkPrompt(editor);
  if (!prompt) return;
  setLinkPrompt(editor, null);
  insertChoice(editor, "link", prompt.url, null);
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
            setLinkPrompt(editor, { url });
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
          if (userEdit) setLinkPrompt(editor, null);
          return null;
        },
      }),
    ];
  },
});
