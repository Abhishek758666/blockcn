import type { Editor } from "@tiptap/core";
import { createLowlight } from "lowlight";
import plaintext from "highlight.js/lib/languages/plaintext";
import { allowWhileLocked } from "../../../editor-core/lock/EditorLock";
import { NOT_AN_EDIT_META } from "../../../editor-core/changeMeta";

/**
 * Only plaintext is registered up front. Every other grammar in lowlight's
 * `common` set loads the first time a code block uses it.
 */
export const lowlight = createLowlight({ plaintext });

/**
 * The rest of lowlight's `common` set, one lazy chunk each. Literal import
 * paths, so bundlers can split them.
 */
export const grammarLoaders: Record<string, () => Promise<{ default: Parameters<typeof lowlight.register>[1] }>> = {
  bash: () => import("highlight.js/lib/languages/bash"),
  css: () => import("highlight.js/lib/languages/css"),
  javascript: () => import("highlight.js/lib/languages/javascript"),
  json: () => import("highlight.js/lib/languages/json"),
  markdown: () => import("highlight.js/lib/languages/markdown"),
  python: () => import("highlight.js/lib/languages/python"),
  typescript: () => import("highlight.js/lib/languages/typescript"),
  xml: () => import("highlight.js/lib/languages/xml"),
  arduino: () => import("highlight.js/lib/languages/arduino"),
  c: () => import("highlight.js/lib/languages/c"),
  cpp: () => import("highlight.js/lib/languages/cpp"),
  csharp: () => import("highlight.js/lib/languages/csharp"),
  diff: () => import("highlight.js/lib/languages/diff"),
  go: () => import("highlight.js/lib/languages/go"),
  graphql: () => import("highlight.js/lib/languages/graphql"),
  ini: () => import("highlight.js/lib/languages/ini"),
  java: () => import("highlight.js/lib/languages/java"),
  kotlin: () => import("highlight.js/lib/languages/kotlin"),
  less: () => import("highlight.js/lib/languages/less"),
  lua: () => import("highlight.js/lib/languages/lua"),
  makefile: () => import("highlight.js/lib/languages/makefile"),
  objectivec: () => import("highlight.js/lib/languages/objectivec"),
  perl: () => import("highlight.js/lib/languages/perl"),
  php: () => import("highlight.js/lib/languages/php"),
  "php-template": () => import("highlight.js/lib/languages/php-template"),
  "python-repl": () => import("highlight.js/lib/languages/python-repl"),
  r: () => import("highlight.js/lib/languages/r"),
  ruby: () => import("highlight.js/lib/languages/ruby"),
  rust: () => import("highlight.js/lib/languages/rust"),
  scss: () => import("highlight.js/lib/languages/scss"),
  shell: () => import("highlight.js/lib/languages/shell"),
  sql: () => import("highlight.js/lib/languages/sql"),
  swift: () => import("highlight.js/lib/languages/swift"),
  vbnet: () => import("highlight.js/lib/languages/vbnet"),
  wasm: () => import("highlight.js/lib/languages/wasm"),
  yaml: () => import("highlight.js/lib/languages/yaml"),
};

/** Aliases of the lazy grammars, which lowlight only knows once a grammar is registered. */
const ALIASES: Record<string, string> = {
  sh: "bash",
  zsh: "bash",
  js: "javascript",
  jsx: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  md: "markdown",
  mkd: "markdown",
  py: "python",
  ts: "typescript",
  tsx: "typescript",
  mts: "typescript",
  cts: "typescript",
  html: "xml",
  htm: "xml",
  xhtml: "xml",
  ino: "arduino",
  h: "c",
  cc: "cpp",
  "c++": "cpp",
  "h++": "cpp",
  hpp: "cpp",
  hh: "cpp",
  hxx: "cpp",
  cxx: "cpp",
  cs: "csharp",
  "c#": "csharp",
  patch: "diff",
  golang: "go",
  gql: "graphql",
  toml: "ini",
  jsp: "java",
  kt: "kotlin",
  kts: "kotlin",
  pluto: "lua",
  mk: "makefile",
  mak: "makefile",
  make: "makefile",
  mm: "objectivec",
  objc: "objectivec",
  "obj-c": "objectivec",
  "obj-c++": "objectivec",
  "objective-c++": "objectivec",
  pl: "perl",
  pm: "perl",
  text: "plaintext",
  txt: "plaintext",
  pycon: "python-repl",
  rb: "ruby",
  gemspec: "ruby",
  podspec: "ruby",
  thor: "ruby",
  irb: "ruby",
  rs: "rust",
  console: "shell",
  shellsession: "shell",
  vb: "vbnet",
  yml: "yaml",
};

const loading = new Map<string, Promise<boolean>>();

/** Registers `language` if it can be loaded; resolves whether it is now available. */
export function loadCodeLanguage(language: string): Promise<boolean> {
  if (lowlight.registered(language)) return Promise.resolve(true);
  language = ALIASES[language] ?? language;
  if (lowlight.registered(language)) return Promise.resolve(true);
  const loader = grammarLoaders[language];
  if (!loader) return Promise.resolve(false);
  let pending = loading.get(language);
  if (!pending) {
    pending = (async () => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const grammar = await loader();
          lowlight.register(language, grammar.default);
          return true;
        } catch {
          if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 50 * 2 ** attempt));
        }
      }
      return false;
    })().finally(() => {
      if (!lowlight.registered(language)) loading.delete(language);
    });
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
