import { Editor } from "@tiptap/core";
import type { StarterKitOptions } from "@tiptap/starter-kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createBlockcnEditor } from "@/editor-core/addon";
import { headingLevelsOf } from "@/editor-core/schema/coreAvailability";
import { createEditorExtensions } from "@/editor-core/schema/extensions";

const paragraph = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hi" }] }] };

function open(options: Parameters<typeof createEditorExtensions>[0] = {}) {
  return new Editor({ extensions: createEditorExtensions(options), content: paragraph });
}

function extension(editor: Editor, name: string) {
  return editor.extensionManager.extensions.find((entry) => entry.name === name);
}

let editor: Editor | undefined;
afterEach(() => {
  editor?.destroy();
  editor = undefined;
});

describe("starterKit passthrough", () => {
  it("overrides link openOnClick and keeps the other link defaults", () => {
    editor = open({ starterKit: { link: { openOnClick: true } } });
    expect(extension(editor, "link")?.options.openOnClick).toBe(true);
    expect(extension(editor, "link")?.options.autolink).toBe(true);
    expect(extension(editor, "link")?.options.HTMLAttributes).toMatchObject({
      rel: "noopener noreferrer",
      target: "_blank",
    });
  });

  it("overrides the drop cursor color and keeps width and class", () => {
    editor = open({ starterKit: { dropcursor: { color: "red" } } });
    const dropcursor = extension(editor, "dropCursor");
    expect(dropcursor?.options.color).toBe("red");
    expect(dropcursor?.options.width).toBe(3);
    expect(dropcursor?.options.class).toBe("notion-dropcursor");
  });

  it("disables strike", () => {
    editor = open({ starterKit: { strike: false } });
    expect(editor.schema.marks.strike).toBeUndefined();
    expect(editor.schema.marks.bold).toBeTruthy();
  });

  it("keeps document and codeBlock, and warns once when they are overridden", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    editor = open({ starterKit: { document: false, codeBlock: false } });
    expect(warn).not.toHaveBeenCalled();
    editor.destroy();

    const override = {
      document: true,
      codeBlock: { HTMLAttributes: { class: "nope" } },
    } as unknown as Partial<StarterKitOptions>;
    editor = open({ starterKit: override });
    expect(editor.schema.nodes.doc.spec.attrs?.schemaVersion).toBeTruthy();
    const codeBlocks = editor.extensionManager.extensions.filter((entry) => entry.name === "codeBlock");
    expect(codeBlocks).toHaveLength(1);
    expect(codeBlocks[0]?.options.lowlight).toBeTruthy();
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([
      expect.stringContaining("starterKit.document"),
      expect.stringContaining("starterKit.codeBlock"),
    ]);
    editor.destroy();

    editor = open({ starterKit: override });
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it("lets an explicit core key win over starterKit", () => {
    editor = open({
      starterKit: { heading: { levels: [1], HTMLAttributes: { class: "h" } }, blockquote: { HTMLAttributes: { class: "q" } } },
      core: { heading: { levels: [2, 3] }, blockquote: false },
    });
    expect(headingLevelsOf(editor)).toEqual([2, 3]);
    expect(extension(editor, "heading")?.options.HTMLAttributes).toEqual({ class: "h" });
    expect(editor.schema.nodes.blockquote).toBeUndefined();
  });

  it("history: false still removes undo when starterKit turns it on", () => {
    editor = open({ history: false, starterKit: { undoRedo: {} } });
    expect(extension(editor, "undoRedo")).toBeUndefined();
  });

  it("createBlockcnEditor forwards starterKit", () => {
    const kit = createBlockcnEditor({ preset: "core", starterKit: { strike: false } });
    editor = new Editor({ extensions: kit.extensions, content: paragraph });
    expect(editor.schema.marks.strike).toBeUndefined();
  });
});
