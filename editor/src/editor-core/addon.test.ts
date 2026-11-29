import { Editor } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { createBlockcnEditor, defineAddon } from "./addon";

describe("createBlockcnEditor", () => {
  it("installs an add-on once: extensions, slash, chrome, and serializers", () => {
    const note = defineAddon({
      id: "note",
      extensions: [],
      slash: { id: "notes", title: "Notes", items: [] },
      chrome: "note-toolbar",
      serializers: { note: { html: () => "<aside></aside>" } },
    });
    const kit = createBlockcnEditor({ preset: "core", addons: [note] });
    expect(kit.registry.serializers.note).toBe(note.serializers?.note);
    expect(kit.slashCategories.map((category) => category.id)).toEqual(["notes"]);
    expect(kit.chrome).toEqual(["note-toolbar"]);
    const editor = new Editor({ extensions: kit.extensions });
    expect(editor.schema.nodes.paragraph).toBeTruthy();
    expect(editor.storage.blockcnExport?.registry.serializers.note).toBe(note.serializers?.note);
    editor.destroy();
  });

  it("the default preset adds table and leaves media, columns, and AI out", () => {
    const table = defineAddon({ id: "table", extensions: [], slash: { id: "table", title: "Table", items: [] } });
    const kit = createBlockcnEditor({ table });
    expect(kit.slashCategories.map((category) => category.id)).toContain("table");
    const editor = new Editor({ extensions: kit.extensions });
    expect(editor.schema.nodes.paragraph).toBeTruthy();
    expect(editor.schema.nodes.codeBlock).toBeTruthy();
    expect(editor.schema.nodes.toggle).toBeTruthy();
    expect(editor.schema.nodes.bulletList).toBeTruthy();
    expect(editor.schema.nodes.image).toBeUndefined();
    expect(editor.schema.nodes.columns).toBeUndefined();
    expect(editor.schema.nodes.excalidrawBlock).toBeUndefined();
    editor.destroy();
  });

  it("a passed add-on with the same id replaces the preset one", () => {
    const table = defineAddon({ id: "table", extensions: [], chrome: "preset" });
    const custom = defineAddon({ id: "table", extensions: [], chrome: "custom" });
    const kit = createBlockcnEditor({ table, addons: [custom] });
    expect(kit.chrome).toEqual(["custom"]);
  });
});
