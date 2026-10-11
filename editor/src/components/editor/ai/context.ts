import type { Node as PMNode } from "@tiptap/pm/model";
import type { AskAIContext } from "@/components/editor/ai/transport";

export interface AskAIContextOptions {
  /** Top-level blocks to include before the current one. Defaults to 3. */
  blocksBefore?: number;
  /** Top-level blocks to include after the current one. Defaults to 2. */
  blocksAfter?: number;
  /** Character budget for the whole context, title included. Defaults to 4000. */
  maxChars?: number;
}

const MAX_TITLE_CHARS = 200;

function blockText(node: PMNode): string {
  return node.textBetween(0, node.content.size, "\n", "\n").trim();
}

/** The document title: the first level-1 heading, else the first heading. */
export function documentTitle(doc: PMNode): string | undefined {
  let first: PMNode | undefined;
  let h1: PMNode | undefined;
  doc.forEach((node) => {
    if (node.type.name !== "heading") return;
    first ??= node;
    if (!h1 && node.attrs.level === 1) h1 = node;
  });
  const heading = h1 ?? first;
  const text = heading ? blockText(heading) : "";
  return text || undefined;
}

/**
 * Fits context into `budget` characters, keeping what is nearest the cursor:
 * the title and current block first, then the end of `before` and the start
 * of `after`, sharing what is left.
 */
export function clampAskAIContext(context: AskAIContext, budget: number): AskAIContext {
  let remaining = Math.max(0, budget);
  const take = (value: string | undefined, keepEnd: boolean) => {
    if (!value || remaining <= 0) return undefined;
    const kept =
      value.length <= remaining
        ? value
        : keepEnd
          ? value.slice(value.length - remaining)
          : value.slice(0, remaining);
    remaining -= kept.length;
    return kept;
  };

  const title = take(context.title?.slice(0, MAX_TITLE_CHARS), false);
  const current = take(context.current, false);
  // Hold back up to half of what's left for `after`, so `before` can't take it all.
  const reserved = Math.min(context.after?.length ?? 0, Math.floor(remaining / 2));
  remaining -= reserved;
  const before = take(context.before, true);
  remaining += reserved;
  const after = take(context.after, false);

  return {
    ...(title ? { title } : {}),
    ...(before ? { before } : {}),
    ...(current ? { current } : {}),
    ...(after ? { after } : {}),
  };
}

/**
 * Text around [from, to]: the top-level block(s) it spans, up to
 * `blocksBefore` blocks before and `blocksAfter` after, and the document
 * title, capped at `maxChars`. Empty blocks (and atoms such as images) are
 * skipped and don't count toward the block limits.
 */
export function collectAskAIContext(
  doc: PMNode,
  from: number,
  to: number,
  { blocksBefore = 3, blocksAfter = 2, maxChars = 4000 }: AskAIContextOptions = {},
): AskAIContext {
  const blocks: { end: number; text: string }[] = [];
  doc.forEach((node, offset) => {
    blocks.push({ end: offset + node.nodeSize, text: blockText(node) });
  });

  const first = Math.max(0, blocks.findIndex((block) => from < block.end));
  const lastFound = blocks.findIndex((block) => to <= block.end);
  const last = Math.max(first, lastFound === -1 ? blocks.length - 1 : lastFound);

  const texts = (list: typeof blocks) => list.map((block) => block.text).filter(Boolean);
  const before = blocksBefore > 0 ? texts(blocks.slice(0, first)).slice(-blocksBefore) : [];
  const after = blocksAfter > 0 ? texts(blocks.slice(last + 1)).slice(0, blocksAfter) : [];
  const current = texts(blocks.slice(first, last + 1));

  return clampAskAIContext(
    {
      title: documentTitle(doc),
      before: before.join("\n\n"),
      current: current.join("\n\n"),
      after: after.join("\n\n"),
    },
    maxChars,
  );
}
