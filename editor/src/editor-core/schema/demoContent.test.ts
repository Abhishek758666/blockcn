import { getSchema, type JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { columnsExtensions } from "@/components/editor/addons/columns";
import { mathExtensions } from "@/components/editor/addons/math";
import { mentionExtensions } from "@/components/editor/addons/mentions";
import { tocExtensions } from "@/components/editor/addons/toc";
import { fullSchemaExtensions } from "@/test/editor";
import { DEFAULT_EDITOR_CONTENT } from "./demoContent";

const extensions = [
  ...fullSchemaExtensions,
  ...columnsExtensions,
  ...mathExtensions,
  ...mentionExtensions,
  ...tocExtensions,
];

/**
 * Wrappers for content this schema does not know. They are not examples.
 * The gallery stays out of the starter document so the visual baselines do not grow.
 */
const SKIP = new Set(["doc", "unknownBlock", "unknownInline", "gallery"]);

function collect(node: JSONContent, found: Set<string>) {
  if (node.type) found.add(node.type);
  for (const mark of node.marks ?? []) found.add(mark.type);
  for (const child of node.content ?? []) collect(child, found);
}

describe("DEFAULT_EDITOR_CONTENT", () => {
  it("includes one example of every node and mark in the demo schema", () => {
    const schema = getSchema(extensions);
    const found = new Set<string>();
    collect(DEFAULT_EDITOR_CONTENT, found);
    const missing = [...Object.keys(schema.nodes), ...Object.keys(schema.marks)].filter(
      (name) => !SKIP.has(name) && !found.has(name),
    );
    expect(missing).toEqual([]);
  });
});
