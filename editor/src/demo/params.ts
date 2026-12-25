/** Add-ons the demo bar can turn off. `table` is one of `demoAddons()`, listed last to keep the bar's order. */
export const DEMO_ADDON_IDS = ["media", "excalidraw", "ai", "columns", "math", "mentions", "toc", "comments", "versions", "suggestions", "table"] as const;

export type DemoAddonId = (typeof DEMO_ADDON_IDS)[number];

const ADDON_LABELS: Record<DemoAddonId, string> = {
  media: "Media",
  excalidraw: "Whiteboard",
  ai: "AI",
  columns: "Columns",
  math: "Math",
  mentions: "Mentions",
  toc: "Contents",
  comments: "Comments",
  versions: "Versions",
  suggestions: "Suggestions",
  table: "Table",
};

export function demoAddonLabel(id: DemoAddonId): string {
  return ADDON_LABELS[id];
}

export function isDemoAddonId(value: string): value is DemoAddonId {
  return (DEMO_ADDON_IDS as readonly string[]).includes(value);
}

/** Stable identity for the enabled add-ons. `readDemoParams` returns a new Set on every URL read. */
export function demoAddonKey(addons: ReadonlySet<DemoAddonId>): string {
  return DEMO_ADDON_IDS.filter((id) => addons.has(id)).join(",");
}

/** The add-on set for a `demoAddonKey`. An empty key means none are enabled. */
export function addonsFromKey(key: string): Set<DemoAddonId> {
  return new Set(key.split(",").filter(isDemoAddonId));
}

/** `?theme=light` or `?theme=dark` locks the playground to that theme. Anything else follows the saved or system theme. */
export function readForcedTheme(search: string): "light" | "dark" | undefined {
  const theme = new URLSearchParams(search).get("theme");
  return theme === "light" || theme === "dark" ? theme : undefined;
}

/** Missing `addons` means every add-on. An empty value means none. */
export function readAddons(search: string): Set<DemoAddonId> {
  const raw = new URLSearchParams(search).get("addons");
  if (raw === null) return new Set(DEMO_ADDON_IDS);
  return new Set(raw.split(",").filter(isDemoAddonId));
}

/** Sample locales the playground can switch to. English omits `lang` from the URL. */
export const DEMO_LANGUAGES = [
  { id: "en", label: "English" },
  { id: "de", label: "Deutsch" },
  { id: "es", label: "Español" },
  { id: "fr", label: "Français" },
  { id: "pt", label: "Português" },
  { id: "it", label: "Italiano" },
  { id: "nl", label: "Nederlands" },
  { id: "hi", label: "हिन्दी" },
  { id: "ar", label: "العربية" },
  { id: "ja", label: "日本語" },
  { id: "zh", label: "中文" },
  { id: "ko", label: "한국어" },
] as const;

export type DemoLang = (typeof DEMO_LANGUAGES)[number]["id"];

const DEMO_LANG_IDS = new Set<string>(DEMO_LANGUAGES.map((language) => language.id));

export function isDemoLang(value: string): value is DemoLang {
  return DEMO_LANG_IDS.has(value);
}

export interface DemoParams {
  addons: Set<DemoAddonId>;
  dir?: "rtl";
  /** Absent for English. */
  lang?: Exclude<DemoLang, "en">;
  embedded: boolean;
  readOnly: boolean;
  room: string | null;
  seed: boolean;
}

export function readDemoParams(search: string): DemoParams {
  const params = new URLSearchParams(search);
  return {
    addons: readAddons(search),
    embedded: params.get("embed") === "1",
    dir: params.get("dir") === "rtl" ? "rtl" : undefined,
    lang: readLang(search),
    readOnly: params.get("readonly") === "1",
    room: params.get("room"),
    seed: params.get("seed") === "1",
  };
}

function writeAddons(params: URLSearchParams, enabled: ReadonlySet<DemoAddonId>) {
  if (enabled.size === DEMO_ADDON_IDS.length) params.delete("addons");
  else params.set("addons", DEMO_ADDON_IDS.filter((id) => enabled.has(id)).join(","));
}

/** Search string after pressing one add-on. All-on omits the param so the default URL stays clean. */
export function toggleAddon(search: string, id: DemoAddonId): string {
  const params = new URLSearchParams(search);
  const enabled = readAddons(search);
  if (enabled.has(id)) enabled.delete(id);
  else enabled.add(id);
  writeAddons(params, enabled);
  return params.toString();
}

function readLang(search: string): DemoParams["lang"] {
  const raw = new URLSearchParams(search).get("lang");
  if (!raw || !isDemoLang(raw) || raw === "en") return undefined;
  return raw;
}

/** Search string after choosing a language. English drops the param. */
export function setLang(search: string, lang: DemoLang): string {
  const params = new URLSearchParams(search);
  if (lang === "en") params.delete("lang");
  else params.set("lang", lang);
  return params.toString();
}

export function toggleParam(search: string, key: string, onValue: string): string {
  const params = new URLSearchParams(search);
  if (params.get(key) === onValue) params.delete(key);
  else params.set(key, onValue);
  return params.toString();
}

/**
 * Add-on, language, direction, and read-only toggles stay in the current tab.
 * Starting or leaving a room does not: that mounts a different editor.
 */
export function keepsDemoSession(currentSearch: string, nextSearch: string): boolean {
  return new URLSearchParams(currentSearch).get("room") === new URLSearchParams(nextSearch).get("room");
}

/** `?room=` plus the current toggles. `seed=1` tells that tab to load the saved snapshot once. */
export function collaborateSearch(search: string, room: string): string {
  const params = new URLSearchParams(search);
  params.set("room", room);
  params.set("seed", "1");
  return params.toString();
}
