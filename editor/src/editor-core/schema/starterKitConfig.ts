import type { StarterKitOptions } from "@tiptap/starter-kit";
import { type CoreOptions, type ResolvedCore } from "./coreOptions";

const warned = new Set<"document" | "codeBlock">();

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Objects merge. `false`, arrays, and other values replace the base. */
function deepMerge(base: unknown, override: unknown): unknown {
  if (override === undefined) return base;
  if (!isPlainObject(base) || !isPlainObject(override)) return override;
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined) continue;
    out[key] = key in base ? deepMerge(base[key], value) : value;
  }
  return out;
}

function warnEnforced(key: "document" | "codeBlock") {
  if (process.env.NODE_ENV === "production" || warned.has(key)) return;
  warned.add(key);
  const owned = key === "document" ? "document node" : "code block";
  console.warn(`starterKit.${key} is ignored. blockcn supplies its own ${owned}.`);
}

function overlay(current: unknown, next: false | object): unknown {
  if (next === false) return false;
  if (!isPlainObject(current)) return { ...next };
  return deepMerge(current, next);
}

/**
 * StarterKit options: our defaults, then `starterKit`, then an explicit `core`
 * key. `core` wins where both set the same field. `document` and `codeBlock`
 * stay off (we supply those nodes). `history: false` still removes undo.
 */
export function starterKitOptions({
  history,
  core,
  resolved,
  starterKit,
}: {
  history: boolean;
  core?: CoreOptions;
  resolved: ResolvedCore;
  starterKit?: Partial<StarterKitOptions>;
}): Partial<StarterKitOptions> {
  const defaults: Partial<StarterKitOptions> = {
    document: false,
    codeBlock: false,
    heading: { levels: [1, 2, 3, 4] },
    link: {
      openOnClick: false,
      autolink: true,
      HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
    },
    dropcursor: {
      color: "var(--blockcn-drop-cursor)",
      width: 3,
      class: "notion-dropcursor",
    },
  };
  const config = deepMerge(defaults, starterKit ?? {}) as Partial<StarterKitOptions>;

  if (starterKit && "document" in starterKit && starterKit.document !== false) warnEnforced("document");
  if (starterKit && "codeBlock" in starterKit && starterKit.codeBlock !== false) warnEnforced("codeBlock");
  config.document = false;
  config.codeBlock = false;

  if (core?.heading !== undefined) {
    config.heading =
      resolved.heading === false
        ? false
        : (overlay(config.heading, { levels: resolved.heading.levels }) as Partial<StarterKitOptions>["heading"]);
  }
  if (core?.blockquote !== undefined) config.blockquote = overlay(config.blockquote, core.blockquote) as typeof config.blockquote;
  if (core?.horizontalRule !== undefined) {
    config.horizontalRule = overlay(config.horizontalRule, core.horizontalRule) as typeof config.horizontalRule;
  }
  if (core?.bulletList !== undefined) config.bulletList = overlay(config.bulletList, core.bulletList) as typeof config.bulletList;
  if (core?.orderedList !== undefined) {
    config.orderedList = overlay(config.orderedList, core.orderedList) as typeof config.orderedList;
  }
  if (config.bulletList === false && config.orderedList === false) {
    config.listItem = false;
    config.listKeymap = false;
  }
  if (!history) config.undoRedo = false;
  return config;
}
