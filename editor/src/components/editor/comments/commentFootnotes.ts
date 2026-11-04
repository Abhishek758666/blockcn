import type { JSONContent } from "@tiptap/core";
import type { CommentEntry, CommentThread } from "./commentTypes";

const COMMENT = "comment";
const MENTION_TOKEN = /@\[([^\]\n]+)\]\(([^)\s]+)\)/g;

/** A comment body as plain text: `@[Ada](ada)` becomes `@Ada`. */
export function commentPlainText(body: string): string {
  return body.replace(MENTION_TOKEN, (_match, label: string) => `@${label}`);
}

function threadIdsOf(node: JSONContent): string[] {
  return (node.marks ?? [])
    .filter((mark) => mark.type === COMMENT && typeof mark.attrs?.threadId === "string")
    .map((mark) => mark.attrs?.threadId as string);
}

function withoutCommentMarks(node: JSONContent): JSONContent {
  if (!node.marks?.some((mark) => mark.type === COMMENT)) return node;
  const marks = node.marks.filter((mark) => mark.type !== COMMENT);
  const next: JSONContent = { ...node };
  if (marks.length > 0) next.marks = marks;
  else delete next.marks;
  return next;
}

/** The document with every comment mark removed. What HTML and Markdown export get by default. */
export function stripCommentMarks(doc: JSONContent): JSONContent {
  const next = withoutCommentMarks(doc);
  if (!doc.content) return next;
  return { ...next, content: doc.content.map(stripCommentMarks) };
}

export interface CommentFootnotesOptions {
  /** Also number resolved threads. Default false. */
  includeResolved?: boolean;
  /** Heading above the list. Default "Comments". */
  title?: string;
}

function commentLine(comment: CommentEntry): JSONContent {
  return {
    type: "listItem",
    content: [
      {
        type: "paragraph",
        content: [
          { type: "text", text: `${comment.author.name}: `, marks: [{ type: "bold" }] },
          { type: "text", text: commentPlainText(comment.body) },
        ],
      },
    ],
  };
}

/**
 * Comment marks become `[1]`, `[2]`… after the anchored text, numbered in
 * document order, and the threads are listed under a heading at the end.
 * Threads that are not anchored in `doc` are left out.
 */
export function commentFootnotes(
  doc: JSONContent,
  threads: readonly CommentThread[],
  options: CommentFootnotesOptions = {},
): JSONContent {
  const byId = new Map(threads.map((thread) => [thread.id, thread]));
  const included = (id: string) => {
    const thread = byId.get(id);
    return Boolean(thread && thread.comments.length > 0 && (options.includeResolved || thread.status === "open"));
  };
  const numbers = new Map<string, number>();
  const numberOf = (id: string) => {
    let number = numbers.get(id);
    if (number === undefined) {
      number = numbers.size + 1;
      numbers.set(id, number);
    }
    return number;
  };

  const walk = (node: JSONContent): JSONContent => {
    if (!node.content) return withoutCommentMarks(node);
    const children = node.content;
    const out: JSONContent[] = [];
    children.forEach((child, index) => {
      const ids = threadIdsOf(child).filter(included);
      for (const id of ids) numberOf(id);
      out.push(walk(child));
      const nextIds = new Set(index + 1 < children.length ? threadIdsOf(children[index + 1]) : []);
      const ending = ids.filter((id) => !nextIds.has(id));
      if (ending.length > 0) {
        out.push({ type: "text", text: ending.map((id) => `[${numberOf(id)}]`).join("") });
      }
    });
    return { ...withoutCommentMarks(node), content: out };
  };

  const body = walk(doc);
  if (numbers.size === 0) return body;
  const items: JSONContent[] = [...numbers.keys()].map((id) => {
    const thread = byId.get(id)!;
    const quote: JSONContent = { type: "paragraph", content: [{ type: "text", text: `“${thread.quote}”`, marks: [{ type: "italic" }] }] };
    return { type: "listItem", content: [quote, { type: "bulletList", content: thread.comments.map(commentLine) }] };
  });
  return {
    ...body,
    content: [
      ...(body.content ?? []),
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: options.title ?? "Comments" }] },
      { type: "orderedList", attrs: { start: 1 }, content: items },
    ],
  };
}
