import type { JSONContent } from "@tiptap/core";
import type { DiffPart } from "./versionTypes";

/** Plain text of a document, one block per line. Atom internals are skipped. */
export function documentText(node: JSONContent): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  const children = node.content ?? [];
  if (children.length === 0) return "";
  const nested = children.some((child) => child.type !== "text" && child.type !== "hardBreak");
  const parts = children.map(documentText);
  return nested ? parts.filter((part) => part.length > 0).join("\n") : parts.join("");
}

function tokenize(text: string): string[] {
  return text.match(/\s+|\S+/g) ?? [];
}

const DIFF_CELL_CAP = 250_000;

/** Longest-common-subsequence diff. Very long texts are one deletion plus one insertion. */
export function diffText(before: string, after: string): DiffPart[] {
  const wordsA = tokenize(before);
  const wordsB = tokenize(after);
  if (wordsA.length * wordsB.length <= DIFF_CELL_CAP) return mergeParts(diffTokens(wordsA, wordsB));
  const linesA = before.split("\n");
  const linesB = after.split("\n");
  if (linesA.length * linesB.length <= DIFF_CELL_CAP) return mergeParts(diffTokens(linesA, linesB));
  const coarse: DiffPart[] = [];
  if (before) coarse.push({ type: "delete", text: before });
  if (after) coarse.push({ type: "insert", text: after });
  return coarse;
}

function diffTokens(a: string[], b: string[]): DiffPart[] {
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    const row = dp[i]!;
    const next = dp[i + 1]!;
    for (let j = m - 1; j >= 0; j -= 1) {
      row[j] = a[i] === b[j] ? next[j + 1]! + 1 : Math.max(next[j]!, row[j + 1]!);
    }
  }
  const parts: DiffPart[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      parts.push({ type: "equal", text: a[i]! });
      i += 1;
      j += 1;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      parts.push({ type: "delete", text: a[i]! });
      i += 1;
    } else {
      parts.push({ type: "insert", text: b[j]! });
      j += 1;
    }
  }
  while (i < n) parts.push({ type: "delete", text: a[i++]! });
  while (j < m) parts.push({ type: "insert", text: b[j++]! });
  return parts;
}

function mergeParts(parts: DiffPart[]): DiffPart[] {
  const merged: DiffPart[] = [];
  for (const part of parts) {
    const last = merged[merged.length - 1];
    if (last && last.type === part.type) last.text += part.text;
    else if (part.text) merged.push({ ...part });
  }
  return merged;
}

/** Insertions and deletions between two documents. `after` is the newer one. */
export function diffDocuments(before: JSONContent, after: JSONContent): DiffPart[] {
  return diffText(documentText(before), documentText(after));
}
