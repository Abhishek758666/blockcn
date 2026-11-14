import type { SlashCategory, SlashItem } from "./items";

const KEY = "blockcn-slash-recent";
const MAX = 5;

export function readSlashRecents(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string").slice(0, MAX);
  } catch {
    return [];
  }
}

export function rememberSlashItem(id: string) {
  try {
    const next = [id, ...readSlashRecents().filter((item) => item !== id)].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // A blocked storage write still leaves the menu usable.
  }
}

/**
 * Lifts the remembered items into a leading category and drops them from
 * their original category, so each id appears once.
 */
export function withSlashRecents(
  categories: readonly SlashCategory[],
  recents: readonly string[],
  title: string,
): SlashCategory[] {
  const byId = new Map(categories.flatMap((category) => category.items.map((item) => [item.id, item])));
  const lifted: SlashItem[] = [];
  for (const id of recents) {
    const item = byId.get(id);
    if (item && !lifted.some((entry) => entry.id === id)) lifted.push({ ...item, category: "recent" });
  }
  if (!lifted.length) return categories.map((category) => ({ ...category, items: [...category.items] }));
  const hidden = new Set(lifted.map((item) => item.id));
  return [
    { id: "recent", title, order: -1, items: lifted },
    ...categories.map((category) => ({
      ...category,
      items: category.items.filter((item) => !hidden.has(item.id)),
    })),
  ];
}
