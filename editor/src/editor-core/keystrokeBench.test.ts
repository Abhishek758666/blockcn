import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";
import { columnsExtensions } from "@/components/editor/addons/columns";
import { loadCodeLanguage } from "@/components/editor/blocks/codeLanguages";
import { mediaExtensions } from "@/components/editor/mediaExtensions";
import { createEditorExtensions } from "@/editor-core/schema/extensions";

const editors: Editor[] = [];
afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

function documentWith(blocks: number) {
  return {
    type: "doc",
    content: Array.from({ length: blocks }, (_, index) => ({
      type: "paragraph",
      content: [{ type: "text", text: `block ${index}` }],
    })),
  };
}

function medianKeystroke(extensions: Editor["options"]["extensions"], blocks: number): number {
  const editor = new Editor({ extensions, content: documentWith(blocks) });
  editors.push(editor);
  const batch = 40;
  const times: number[] = [];
  for (let sample = 0; sample < 5; sample += 1) {
    const started = performance.now();
    for (let stroke = 0; stroke < batch; stroke += 1) {
      editor.view.dispatch(editor.state.tr.insertText("x", 1));
    }
    times.push((performance.now() - started) / batch);
  }
  times.sort((a, b) => a - b);
  return times[2];
}

describe("S6: keystroke cost", () => {
  it("replaces the full-document lowlight scan and still highlights code", async () => {
    await loadCodeLanguage("javascript");
    const editor = new Editor({
      extensions: createEditorExtensions(),
      content: {
        type: "doc",
        content: [{ type: "codeBlock", attrs: { language: "javascript" }, content: [{ type: "text", text: "const a = 1" }] }],
      },
    });
    editors.push(editor);
    expect(editor.state.plugins.some((plugin) => String((plugin as { key?: unknown }).key).startsWith("lowlight"))).toBe(false);
    const marks = editor.state.plugins.flatMap((plugin) => {
      const decorations = plugin.props.decorations?.call(plugin, editor.state);
      if (!decorations || !("find" in decorations)) return [];
      return (decorations.find as () => unknown[])();
    });
    expect(marks.length).toBeGreaterThan(0);
  });

  it("stays within 1.5× StarterKit at 3k and 10k blocks", () => {
    const blockcn = [...createEditorExtensions(), ...mediaExtensions, ...columnsExtensions];
    const kit = [StarterKit];
    const rows = [3_000, 10_000].map((blocks) => {
      const base = medianKeystroke(kit, blocks);
      const ours = medianKeystroke(blockcn, blocks);
      const ratio = ours / base;
      console.log(`S6 keystroke ${blocks} blocks: blockcn ${ours.toFixed(2)} ms, StarterKit ${base.toFixed(2)} ms, ${ratio.toFixed(2)}×`);
      return { blocks, base, ours, ratio };
    });
    for (const row of rows) {
      expect(row.ratio, `${row.blocks} blocks`).toBeLessThanOrEqual(1.5);
    }
  }, 60_000);
});
