import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { getSchema } from "@tiptap/core";
import { prosemirrorJSONToYDoc, yXmlFragmentToProseMirrorRootNode } from "@tiptap/y-tiptap";
import { stripNullBlockIds } from "@/editor-core/schema/blockId";
import { DEFAULT_EDITOR_CONTENT } from "@/editor-core/schema/demoContent";
import { columnsExtensions } from "@/components/editor/addons/columns";
import { mathExtensions } from "@/components/editor/addons/math";
import { mentionExtensions } from "@/components/editor/addons/mentions";
import { tocExtensions } from "@/components/editor/addons/toc";
import { createFootnoteExtensions } from "@/components/editor/footnotes/footnotes";
import { createPageExtensions } from "@/components/editor/pages/pages";
import { createEditor, fullSchemaExtensions } from "@/test/editor";
// The example server's seeding code and template (server/src/collab).
import { jsonToYXmlFragment } from "../../../../../server/src/collab/seed";
import demoSeedRaw from "../../../../../server/src/collab/demo-seed.json?raw";

const extensions = [
  ...fullSchemaExtensions,
  ...columnsExtensions,
  ...mathExtensions,
  ...mentionExtensions,
  ...tocExtensions,
  ...createFootnoteExtensions(),
  ...createPageExtensions({ fetchPages: () => [] }),
];

/**
 * What an editor makes of `content`: schema defaults filled in. Copied as
 * JSON because under jsdom an attribute array (the gallery's images) comes
 * back from another realm, and Yjs rejects values whose constructor is not
 * this realm's Array or Object. A real seed is plain JSON anyway.
 */
function normalized(content: unknown) {
  const editor = createEditor(content as never, extensions);
  try {
    return JSON.parse(JSON.stringify(editor.getJSON()));
  } finally {
    editor.destroy();
  }
}

describe("server-side seed", () => {
  it("server/src/collab/demo-seed.json is the editor's DEFAULT_EDITOR_CONTENT", () => {
    expect(JSON.parse(demoSeedRaw)).toEqual(JSON.parse(JSON.stringify(DEFAULT_EDITOR_CONTENT)));
  });

  it("jsonToYXmlFragment encodes like y-tiptap, so the editor reads back the same document", () => {
    const schema = getSchema(extensions);
    const doc = new Y.Doc();
    jsonToYXmlFragment(JSON.parse(demoSeedRaw), doc.getXmlFragment("default"));
    const read = yXmlFragmentToProseMirrorRootNode(doc.getXmlFragment("default"), schema).toJSON();
    expect(stripNullBlockIds(structuredClone(read))).toEqual(normalized(DEFAULT_EDITOR_CONTENT));

    // And y-tiptap's own encoding of the same document decodes identically.
    const reference = prosemirrorJSONToYDoc(schema, normalized(DEFAULT_EDITOR_CONTENT), "default");
    expect(yXmlFragmentToProseMirrorRootNode(reference.getXmlFragment("default"), schema).toJSON()).toEqual(read);
  });
});
