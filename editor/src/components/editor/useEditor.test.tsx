// jsdom's Range has no layout APIs. ProseMirror calls them while mounting.
const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;

import { useEffect } from "react";
import { cleanup, render, waitFor } from "@testing-library/react";
import type { Editor, EditorOptions } from "@tiptap/core";
import { EditorContent } from "@tiptap/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { editorExtensions } from "@/components/editor/reactExtensions";
import {
  EDITOR_CLASS_NAME,
  createUseEditor,
  mergeEditorOptions,
  useEditor,
  type UseEditorOptions,
} from "@/components/editor/useEditor";

const editors: Editor[] = [];

function useHeldEditor(editor: Editor | null) {
  useEffect(() => {
    if (editor && !editors.includes(editor)) editors.push(editor);
  }, [editor]);
  return editor;
}

function attributesOf(editor: Editor): Record<string, string> {
  const attributes = editor.options.editorProps?.attributes;
  if (!attributes || typeof attributes === "function") {
    throw new Error("expected an attributes object");
  }
  return attributes;
}

function extensionWarnings(warn: { mock: { calls: unknown[][] } }) {
  return warn.mock.calls.filter((args) => String(args[0]).includes("extensions changed"));
}

afterEach(() => {
  cleanup();
  for (const editor of editors) {
    if (!editor.isDestroyed) editor.destroy();
  }
  editors.length = 0;
  vi.restoreAllMocks();
});

describe("mergeEditorOptions", () => {
  const handleKeyDown: NonNullable<EditorOptions["editorProps"]>["handleKeyDown"] = () => false;
  const handlePaste: NonNullable<EditorOptions["editorProps"]>["handlePaste"] = () => false;

  it("lets override fields replace base fields", () => {
    const extensions: UseEditorOptions["extensions"] = [];
    const merged = mergeEditorOptions(
      { content: "base", editable: false, extensions: editorExtensions },
      { content: "override", editable: true, extensions },
    );

    expect(merged.content).toBe("override");
    expect(merged.editable).toBe(true);
    expect(merged.extensions).toBe(extensions);
  });

  it("deep-merges editorProps and attributes", () => {
    const merged = mergeEditorOptions(
      {
        editorProps: {
          handleKeyDown,
          attributes: { class: "from-base", "data-from": "base" },
        },
      },
      {
        editorProps: {
          handlePaste,
          attributes: { spellcheck: "false" },
        },
      },
    );

    expect(merged.editorProps?.handleKeyDown).toBe(handleKeyDown);
    expect(merged.editorProps?.handlePaste).toBe(handlePaste);
    expect(merged.editorProps?.attributes).toEqual({
      class: "from-base",
      "data-from": "base",
      spellcheck: "false",
    });
  });

  it("uses the blockcn class when neither side sets one", () => {
    expect(mergeEditorOptions({}, {}).editorProps?.attributes).toEqual({
      class: EDITOR_CLASS_NAME,
    });
  });

  it("lets the override class replace the base class", () => {
    const merged = mergeEditorOptions(
      { editorProps: { attributes: { class: "from-base", id: "doc" } } },
      { editorProps: { attributes: { class: "from-override" } } },
    );

    expect(merged.editorProps?.attributes).toEqual({
      class: "from-override",
      id: "doc",
    });
  });

  it("does not mutate either input", () => {
    const base: UseEditorOptions = {
      editorProps: { attributes: { class: "from-base", id: "doc" } },
    };
    const override: UseEditorOptions = {
      editorProps: { attributes: { spellcheck: "false" } },
    };

    mergeEditorOptions(base, override);

    expect(base.editorProps?.attributes).toEqual({ class: "from-base", id: "doc" });
    expect(override.editorProps?.attributes).toEqual({ spellcheck: "false" });
  });
});

describe("useEditor", () => {
  it("starts from an empty document", () => {
    function Probe() {
      useHeldEditor(useEditor());
      return null;
    }

    render(<Probe />);

    const editor = editors[0]!;
    expect(editor.getText()).toBe("");
    expect(editor.getHTML()).not.toContain("Welcome to blockcn");
    expect(attributesOf(editor).class).toBe(EDITOR_CLASS_NAME);
  });

  it("puts the blockcn class on the editor element", async () => {
    function Probe() {
      const editor = useHeldEditor(useEditor({ extensions: editorExtensions, content: "<p>Hi</p>" }));
      if (!editor) return null;
      return <EditorContent editor={editor} />;
    }

    render(<Probe />);

    await waitFor(() => {
      expect(document.querySelector(`.${EDITOR_CLASS_NAME}`)).toBeTruthy();
    });
  });

  it("replaces the root class and keeps other attributes", async () => {
    function Probe() {
      const editor = useHeldEditor(
        useEditor({
          extensions: editorExtensions,
          content: "<p>Hi</p>",
          editorProps: { attributes: { class: "custom-root", spellcheck: "false" } },
        }),
      );
      if (!editor) return null;
      return <EditorContent editor={editor} />;
    }

    render(<Probe />);

    await waitFor(() => {
      const root = document.querySelector(".custom-root");
      expect(root).toBeTruthy();
      expect(root?.getAttribute("spellcheck")).toBe("false");
      expect(document.querySelector(`.${EDITOR_CLASS_NAME}`)).toBeNull();
    });
  });

  it("keeps the same editor when the extensions array changes and deps are omitted", () => {
    let token = 0;
    function Probe() {
      useHeldEditor(
        useEditor({
          extensions: token === 0 ? editorExtensions : [...editorExtensions],
          content: "<p>Hi</p>",
        }),
      );
      return null;
    }

    const { rerender } = render(<Probe />);
    const first = editors[0];
    token = 1;
    rerender(<Probe />);

    expect(editors).toHaveLength(1);
    expect(editors[0]).toBe(first);
    expect(first?.isDestroyed).toBe(false);
  });

  it("recreates the editor when deps change", async () => {
    let token = 0;
    function Probe() {
      const extensions = token === 0 ? editorExtensions : [...editorExtensions];
      useHeldEditor(useEditor({ extensions, content: "<p>Hi</p>" }, [token]));
      return null;
    }

    const { rerender } = render(<Probe />);
    const first = editors[0];
    token = 1;
    rerender(<Probe />);

    await waitFor(() => {
      expect(editors.length).toBeGreaterThan(1);
    });
    expect(editors.at(-1)).not.toBe(first);
    expect(first?.isDestroyed).toBe(true);
  });

  it("warns in development when extensions change without deps", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let token = 0;
    function Probe() {
      const extensions = token === 0 ? editorExtensions : [...editorExtensions];
      useHeldEditor(useEditor({ extensions, content: "" }));
      return null;
    }

    const { rerender } = render(<Probe />);
    expect(extensionWarnings(warn)).toHaveLength(0);

    token = 1;
    rerender(<Probe />);

    expect(extensionWarnings(warn)).toHaveLength(1);
  });

  it("does not warn when deps are passed", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let token = 0;
    function Probe() {
      const extensions = token === 0 ? editorExtensions : [...editorExtensions];
      useHeldEditor(useEditor({ extensions, content: "" }, [token]));
      return null;
    }

    const { rerender } = render(<Probe />);
    token = 1;
    rerender(<Probe />);

    expect(extensionWarnings(warn)).toHaveLength(0);
  });
});

describe("createUseEditor", () => {
  const handleKeyDown: NonNullable<EditorOptions["editorProps"]>["handleKeyDown"] = () => false;
  const handlePaste: NonNullable<EditorOptions["editorProps"]>["handlePaste"] = () => false;

  const usePresetEditor = createUseEditor({
    content: "<p>preset</p>",
    editable: false,
    editorProps: {
      handleKeyDown,
      attributes: { class: "from-preset", "data-layer": "preset" },
    },
  });

  it("applies preset options under per-call options", () => {
    function Probe() {
      useHeldEditor(
        usePresetEditor({
          content: "<p>call</p>",
          editable: true,
          editorProps: {
            handlePaste,
            attributes: { spellcheck: "false" },
          },
        }),
      );
      return null;
    }

    render(<Probe />);

    const editor = editors[0]!;
    expect(editor.getHTML()).toContain("call");
    expect(editor.getHTML()).not.toContain("preset");
    expect(editor.isEditable).toBe(true);
    expect(editor.options.editorProps?.handleKeyDown).toBe(handleKeyDown);
    expect(editor.options.editorProps?.handlePaste).toBe(handlePaste);
    expect(attributesOf(editor)).toEqual({
      class: "from-preset",
      "data-layer": "preset",
      spellcheck: "false",
    });
  });

  it("lets a call replace the preset class without dropping preset attributes", () => {
    function Probe() {
      useHeldEditor(
        usePresetEditor({
          editorProps: { attributes: { class: "from-call" } },
        }),
      );
      return null;
    }

    render(<Probe />);

    const editor = editors[0]!;
    expect(attributesOf(editor)).toEqual({
      class: "from-call",
      "data-layer": "preset",
    });
    expect(editor.getHTML()).toContain("preset");
    expect(editor.isEditable).toBe(false);
  });

  it("lets an explicit empty document replace preset content", () => {
    function Probe() {
      useHeldEditor(usePresetEditor({ content: "" }));
      return null;
    }

    render(<Probe />);

    expect(editors[0]!.getText()).toBe("");
  });
});
