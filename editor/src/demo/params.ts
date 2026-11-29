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

/** Missing `addons` means every add-on. An empty value means none. */
export function readAddons(search: string): Set<DemoAddonId> {
  const raw = new URLSearchParams(search).get("addons");
  if (raw === null) return new Set(DEMO_ADDON_IDS);
  return new Set(raw.split(",").filter(isDemoAddonId));
}

export interface DemoParams {
  addons: Set<DemoAddonId>;
  dir?: "rtl";
  lang?: "de";
  readOnly: boolean;
  room: string | null;
  seed: boolean;
}

export function readDemoParams(search: string): DemoParams {
  const params = new URLSearchParams(search);
  return {
    addons: readAddons(search),
    dir: params.get("dir") === "rtl" ? "rtl" : undefined,
    lang: params.get("lang") === "de" ? "de" : undefined,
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

export function toggleParam(search: string, key: string, onValue: string): string {
  const params = new URLSearchParams(search);
  if (params.get(key) === onValue) params.delete(key);
  else params.set(key, onValue);
  return params.toString();
}

/** `?room=` plus the current toggles. `seed=1` tells that tab to load the saved snapshot once. */
export function collaborateSearch(search: string, room: string): string {
  const params = new URLSearchParams(search);
  params.set("room", room);
  params.set("seed", "1");
  return params.toString();
}
