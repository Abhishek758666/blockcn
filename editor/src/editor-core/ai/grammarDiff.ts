export interface DiffSpan {
  kind: "same" | "del" | "ins";
  text: string;
}

/** Split on whitespace but keep the spaces, so the preview can show them. */
function pieces(value: string): string[] {
  return value.split(/(\s+)/).filter((part) => part.length > 0);
}

/**
 * Word-level diff. Long inputs fall back to one deletion and one insertion
 * so the comparison stays bounded.
 */
export function diffWords(before: string, after: string): DiffSpan[] {
  const a = pieces(before);
  const b = pieces(after);
  if (a.length * b.length > 40_000) {
    return [
      ...(before ? [{ kind: "del" as const, text: before }] : []),
      ...(after ? [{ kind: "ins" as const, text: after }] : []),
    ];
  }

  const next = Array.from({ length: a.length + 1 }, () => Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      next[i][j] = a[i] === b[j] ? next[i + 1][j + 1] + 1 : Math.max(next[i + 1][j], next[i][j + 1]);
    }
  }

  const spans: DiffSpan[] = [];
  const push = (kind: DiffSpan["kind"], text: string) => {
    const last = spans.at(-1);
    if (last?.kind === kind) last.text += text;
    else spans.push({ kind, text });
  };

  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      push("same", a[i]);
      i += 1;
      j += 1;
    } else if (next[i + 1][j] >= next[i][j + 1]) {
      push("del", a[i]);
      i += 1;
    } else {
      push("ins", b[j]);
      j += 1;
    }
  }
  while (i < a.length) push("del", a[i++]);
  while (j < b.length) push("ins", b[j++]);
  return spans;
}

/** Renders a word diff into `parent`. Text only; nothing is parsed as HTML. */
export function appendGrammarDiff(parent: HTMLElement, before: string, after: string) {
  const root = document.createElement("div");
  root.className = "ai-diff";
  for (const span of diffWords(before, after)) {
    const node = document.createElement(span.kind === "del" ? "del" : span.kind === "ins" ? "ins" : "span");
    node.textContent = span.text;
    root.append(node);
  }
  parent.append(root);
}
