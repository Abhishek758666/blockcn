/**
 * Every blockcn command and its default key. Apps pass a partial override to
 * `createEditorExtensions({ shortcuts })`. `false` drops that binding.
 * Bold, italic, and underline are listed so tooltips and a help dialog can
 * show them; StarterKit still owns those key handlers.
 */
export const BLOCKCN_COMMAND_IDS = [
  "moveBlockUp",
  "moveBlockDown",
  "duplicateBlock",
  "link",
  "unlink",
  "openBlockMenu",
  "focusToolbar",
  "extendSelectionDown",
  "extendSelectionUp",
  "selectAllBlocks",
  "escapeSelection",
  "moveSelectionDown",
  "moveSelectionUp",
  "deleteSelection",
  "bold",
  "italic",
  "underline",
  "find",
  "replace",
] as const;

export type BlockcnCommandId = (typeof BLOCKCN_COMMAND_IDS)[number];

/** One key (`"Mod-d"`), several keys, or `false` to disable. */
export type ShortcutBinding = string | readonly string[] | false;

export type ShortcutsOption = Partial<Record<BlockcnCommandId, ShortcutBinding>>;

export type ResolvedShortcuts = Record<BlockcnCommandId, ShortcutBinding>;

export const DEFAULT_SHORTCUTS: Record<BlockcnCommandId, string | readonly string[]> = {
  moveBlockUp: "Mod-Shift-ArrowUp",
  moveBlockDown: "Mod-Shift-ArrowDown",
  duplicateBlock: "Mod-d",
  link: "Mod-k",
  unlink: "Mod-Shift-k",
  openBlockMenu: "Mod-/",
  focusToolbar: "Alt-F10",
  extendSelectionDown: "Shift-ArrowDown",
  extendSelectionUp: "Shift-ArrowUp",
  selectAllBlocks: "Mod-a",
  escapeSelection: "Escape",
  moveSelectionDown: "Alt-Shift-ArrowDown",
  moveSelectionUp: "Alt-Shift-ArrowUp",
  deleteSelection: ["Backspace", "Delete"],
  bold: "Mod-b",
  italic: "Mod-i",
  underline: "Mod-u",
  find: "Mod-f",
  replace: ["Mod-Alt-f", "Mod-h"],
};

export function resolveShortcuts(overrides?: ShortcutsOption): ResolvedShortcuts {
  const resolved: ResolvedShortcuts = { ...DEFAULT_SHORTCUTS };
  if (!overrides) return resolved;
  for (const id of BLOCKCN_COMMAND_IDS) {
    if (Object.prototype.hasOwnProperty.call(overrides, id)) {
      resolved[id] = overrides[id] ?? false;
    }
  }
  return resolved;
}

export function shortcutKeys(binding: ShortcutBinding | undefined): string[] {
  if (binding == null || binding === false) return [];
  return typeof binding === "string" ? [binding] : [...binding];
}

/** Tiptap keymap fragment. A command omitted from `handlers` is display-only. */
export function bindShortcuts(
  shortcuts: ResolvedShortcuts,
  handlers: Partial<Record<BlockcnCommandId, () => boolean>>,
): Record<string, () => boolean> {
  const map: Record<string, () => boolean> = {};
  for (const id of BLOCKCN_COMMAND_IDS) {
    const run = handlers[id];
    if (!run) continue;
    for (const key of shortcutKeys(shortcuts[id])) map[key] = run;
  }
  return map;
}

function isMac(): boolean {
  if (typeof navigator === "undefined") return false;
  const platform = navigator.platform || "";
  const agent = navigator.userAgent || "";
  return /Mac|iPhone|iPad|iPod/.test(platform) || /Mac/.test(agent);
}

const MODIFIER: Record<string, { mac: string; other: string }> = {
  Mod: { mac: "⌘", other: "Ctrl" },
  Alt: { mac: "⌥", other: "Alt" },
  Shift: { mac: "⇧", other: "Shift" },
  Ctrl: { mac: "⌃", other: "Ctrl" },
  Meta: { mac: "⌘", other: "Meta" },
};

/** `Mod-b` becomes `⌘B` on a Mac and `Ctrl+B` elsewhere. `false` is empty. */
export function formatShortcut(binding: ShortcutBinding | null | undefined): string {
  if (binding == null || binding === false) return "";
  const mac = isMac();
  const keys = typeof binding === "string" ? [binding] : [...binding];
  return keys
    .map((key) =>
      key
        .split("-")
        .map((part) => {
          const named = MODIFIER[part];
          if (named) return mac ? named.mac : named.other;
          return part.length === 1 ? part.toUpperCase() : part;
        })
        .join(mac ? "" : "+"),
    )
    .join(", ");
}
