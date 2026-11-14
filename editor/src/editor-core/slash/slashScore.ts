/** Rank a slash row. Higher wins. Equal scores keep the original order. */
export function slashFieldScore(fields: readonly string[], query: string): number {
  if (!query) return 1;
  let best = 0;
  for (const field of fields) {
    const text = field.normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase();
    if (!text) continue;
    if (text === query) best = Math.max(best, 400);
    else if (text.split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(query))) best = Math.max(best, 300);
    else if (text.includes(query)) best = Math.max(best, 200);
    else if (query.length >= 2 && isSubsequence(text, query)) best = Math.max(best, 100);
  }
  return best;
}

function isSubsequence(text: string, query: string): boolean {
  let index = 0;
  for (const char of text) {
    if (char === query[index]) index += 1;
    if (index === query.length) return true;
  }
  return false;
}

/** Stable: a higher score comes first, and ties stay in input order. */
export function rankByScore<T>(items: readonly T[], query: string, fields: (item: T) => readonly string[]): T[] {
  return items
    .map((item, index) => ({ item, index, score: slashFieldScore(fields(item), query) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((row) => row.item);
}
