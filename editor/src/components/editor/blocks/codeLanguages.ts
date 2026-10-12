import type { Editor } from "@tiptap/core";
import { createLowlight } from "lowlight";
import bash from "highlight.js/lib/languages/bash";
import css from "highlight.js/lib/languages/css";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import markdown from "highlight.js/lib/languages/markdown";
import python from "highlight.js/lib/languages/python";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import { allowWhileLocked } from "../../../editor-core/lock/EditorLock";
import { NOT_AN_EDIT_META } from "../../../editor-core/changeMeta";

/**
 * A small set of grammars ships with the editor; the rest load the first time
 * a code block uses them, so the main bundle doesn't carry every language.
 */
export const lowlight = createLowlight({ bash, css, javascript, json, markdown, python, typescript, xml });

const LOADERS: Record<string, () => Promise<{ default: Parameters<typeof lowlight.register>[1] }>> = {
  c: () => import("highlight.js/lib/languages/c"),
  cpp: () => import("highlight.js/lib/languages/cpp"),
  go: () => import("highlight.js/lib/languages/go"),
  java: () => import("highlight.js/lib/languages/java"),
  rust: () => import("highlight.js/lib/languages/rust"),
  sql: () => import("highlight.js/lib/languages/sql"),
  yaml: () => import("highlight.js/lib/languages/yaml"),
};

const loading = new Map<string, Promise<boolean>>();

/** Registers `language` if it can be loaded; resolves whether it is now available. */
export function loadCodeLanguage(language: string): Promise<boolean> {
  if (lowlight.registered(language)) return Promise.resolve(true);
  const loader = LOADERS[language];
  if (!loader) return Promise.resolve(false);
  let pending = loading.get(language);
  if (!pending) {
    pending = loader().then(
      (module) => {
        lowlight.register(language, module.default);
        return true;
      },
      () => false,
    );
    loading.set(language, pending);
  }
  return pending;
}

/** Loads the grammar for the code block at `pos`, then re-highlights it. */
export function highlightWhenLoaded(editor: Editor, getPos: () => number | undefined, language: string) {
  if (!language || lowlight.registered(language)) return;
  void loadCodeLanguage(language).then((loaded) => {
    const pos = getPos();
    if (!loaded || pos === undefined || editor.isDestroyed) return;
    const node = editor.state.doc.nodeAt(pos);
    if (!node || node.attrs.language !== language) return;
    // A step spanning the block makes the lowlight plugin recompute it. Not an edit: no undo step, no onChange/autosave.
    const tr = editor.state.tr
      .setNodeMarkup(pos, undefined, node.attrs)
      .setMeta("addToHistory", false)
      .setMeta(NOT_AN_EDIT_META, true);
    editor.view.dispatch(allowWhileLocked(tr));
  });
}
