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

/** Median of several trials after a warmup, so one GC pause does not decide the ratio. */
function stableRatio(
  blockcn: Editor["options"]["extensions"],
  kit: Editor["options"]["extensions"],
  blocks: number,
): number {
  medianKeystroke(kit, blocks);
  medianKeystroke(blockcn, blocks);
  const ratios = [0, 1, 2].map(() => medianKeystroke(blockcn, blocks) / medianKeystroke(kit, blocks));
  ratios.sort((a, b) => a - b);
  return ratios[1];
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

  it("stays within 2× StarterKit at 3k and 10k blocks", () => {
    const blockcn = [...createEditorExtensions(), ...mediaExtensions, ...columnsExtensions];
    const kit = [StarterKit];
    // Local machines land near 1.3× at 10k blocks. A GitHub runner measured 1.77×
    // for the same code. 2× still rejects the old ~3× full-document scan.
    const rows = [3_000, 10_000].map((blocks) => {
      const ratio = stableRatio(blockcn, kit, blocks);
      console.log(`S6 keystroke ${blocks} blocks: ${ratio.toFixed(2)}×`);
      return { blocks, ratio };
    });
    for (const row of rows) {
      expect(row.ratio, `${row.blocks} blocks`).toBeLessThanOrEqual(2);
    }
  }, 60_000);
});
