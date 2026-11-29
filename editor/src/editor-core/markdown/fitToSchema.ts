import type { JSONContent } from "@tiptap/core";
import { Fragment, type ContentMatch, type NodeType, type Schema } from "@tiptap/pm/model";

/**
 * Makes parsed Markdown fit the editor's schema, so `setContent` and
 * `insertContent` accept it instead of throwing "Invalid JSON content".
 *
 * Markdown allows things the schema does not, and the parser keeps them:
 * - an image inside a line of text (README badges, `[![img](src)](href)`, an
 *   image in a table cell or list item). Images are blocks here, so the text
 *   block is split around them;
 * - a heading as a list item's first child (`- # Title`). The item takes a
 *   paragraph first, so the heading becomes one;
 * - an empty file. A document needs one block.
 *
 * Bottom-up and driven by the schema, so add-on nodes are handled the same way.
 * A document that already fits is returned unchanged.
 */
export function fitToSchema(doc: JSONContent, schema: Schema): JSONContent {
  return fitNode(doc, schema);
}

function nodeType(node: JSONContent, schema: Schema): NodeType | undefined {
  return node.type ? schema.nodes[node.type] : undefined;
}

/** Unknown types are left for the content schema's unknown-node wrapping. */
function isInline(node: JSONContent, schema: Schema): boolean {
  return nodeType(node, schema)?.isInline ?? true;
}

function fitNode(node: JSONContent, schema: Schema): JSONContent {
  const type = nodeType(node, schema);
  if (!type || type.isLeaf) return node;
  const original = node.content ?? [];
  const children = original.map((child) => fitNode(child, schema));
  const childrenChanged = children.some((child, index) => child !== original[index]);
  // A text block's stray blocks are lifted out by its parent, which can hold them.
  if (type.isTextblock) return childrenChanged ? { ...node, content: children } : node;
  const lifted = children.flatMap((child) => splitTextblock(child, schema));
  const content = fitContent(type, lifted, schema);
  const unchanged = content.length === original.length && content.every((child, index) => child === original[index]);
  return unchanged ? node : { ...node, content };
}

/** `p("a ", image, " b")` → `p("a "), image, p(" b")`. Whitespace-only pieces are dropped. */
function splitTextblock(node: JSONContent, schema: Schema): JSONContent[] {
  const type = nodeType(node, schema);
  if (!type?.isTextblock || !node.content?.some((child) => !isInline(child, schema))) return [node];
  const out: JSONContent[] = [];
  let run: JSONContent[] = [];
  const flush = () => {
    if (run.some((child) => child.type !== "text" || (child.text ?? "").trim() !== "")) out.push({ ...node, content: run });
    run = [];
  };
  for (const child of node.content) {
    if (isInline(child, schema)) run.push(child);
    else {
      flush();
      out.push(child);
    }
  }
  flush();
  return out;
}

function fits(type: NodeType, children: readonly JSONContent[], schema: Schema): boolean {
  try {
    const nodes = children.map((child) => schema.nodeFromJSON(child));
    type.create(null, Fragment.fromArray(nodes)).check();
    return true;
  } catch {
    return false;
  }
}

/** Drops marks the parent does not allow on a block child (a link left on a lifted image). */
function withAllowedMarks(parent: NodeType, child: JSONContent, schema: Schema): JSONContent {
  if (!child.marks?.length || isInline(child, schema)) return child;
  const marks = child.marks.filter((mark) => {
    const markType = schema.marks[mark.type];
    return markType ? parent.allowsMarkType(markType) : false;
  });
  if (marks.length === child.marks.length) return child;
  const next = { ...child };
  if (marks.length) next.marks = marks;
  else delete next.marks;
  return next;
}

function wrap(child: JSONContent, wrappers: readonly NodeType[]): JSONContent {
  return wrappers.reduceRight<JSONContent>((inner, wrapper) => ({ type: wrapper.name, content: [inner] }), child);
}

function fitContent(type: NodeType, children: JSONContent[], schema: Schema): JSONContent[] {
  // Unknown node types are wrapped later by the content schema; repairing around them would guess.
  if (children.some((child) => !nodeType(child, schema))) return children;
  const marked = children.map((child) => withAllowedMarks(type, child, schema));
  if (marked.length > 0 && fits(type, marked, schema)) return marked.every((child, i) => child === children[i]) ? children : marked;
  const out: JSONContent[] = [];
  let match: ContentMatch | null = type.contentMatch;
  for (const child of marked) {
    const childType = nodeType(child, schema);
    if (!match || !childType) {
      out.push(child);
      continue;
    }
    const direct = match.matchType(childType);
    if (direct) {
      out.push(child);
      match = direct;
      continue;
    }
    // A text block where another text block is required (a heading opening a list item).
    const fallback = match.defaultType;
    if (childType.isTextblock && fallback?.isTextblock && match.matchType(fallback)) {
      out.push(child.content ? { type: fallback.name, content: child.content } : { type: fallback.name });
      match = match.matchType(fallback);
      continue;
    }
    const needed = match.fillBefore(Fragment.from(schema.nodeFromJSON(child)));
    if (needed) {
      let filled: ContentMatch | null = match;
      needed.forEach((node) => {
        out.push(node.toJSON() as JSONContent);
        filled = filled?.matchType(node.type) ?? null;
      });
      const afterFill = filled?.matchType(childType);
      if (afterFill) {
        out.push(child);
        match = afterFill;
        continue;
      }
    }
    const wrappers = match.findWrapping(childType);
    if (wrappers?.length && match.matchType(wrappers[0]!)) {
      out.push(wrap(child, wrappers));
      match = match.matchType(wrappers[0]!);
      continue;
    }
    out.push(child);
  }
  // Required content that is missing (an empty document or cell).
  const fill = match?.fillBefore(Fragment.empty, true);
  if (fill?.childCount) fill.forEach((node) => out.push(node.toJSON() as JSONContent));
  return out;
}
