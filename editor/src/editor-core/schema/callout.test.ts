import { describe, expect, it } from "vitest";
import { loadMarkdownManager, parseMarkdown } from "@/editor-core/markdown/manager";
import { classifyMarkdownPaste } from "@/editor-core/paste/markdownPaste";
import { calloutsFromAdmonitions } from "@/editor-core/schema/calloutAdmonition";
import { CALLOUT_TYPE_COLOR } from "@/editor-core/schema/calloutTypes";
import { serializeHtmlBody, serializeMarkdown } from "@/lib/export/serialize";
import { createEditor, doc, p, text } from "@/test/editor";

describe("callout types", () => {
  it("exports a preset as a GitHub admonition and leaves an untyped callout as an emoji quote", () => {
    const warning = createEditor(
      doc({
        type: "callout",
        attrs: { type: "warning", icon: "warning", color: "orange" },
        content: [p(text("Watch out"))],
      }),
    );
    expect(serializeMarkdown(warning.getJSON(), undefined, warning)).toContain("> [!WARNING]\n> Watch out");
    warning.destroy();

    const legacy = createEditor(doc({ type: "callout", content: [p(text("Idea"))] }));
    const markdown = serializeMarkdown(legacy.getJSON(), undefined, legacy);
    expect(markdown).toContain("> 💡 Idea");
    expect(markdown).not.toContain("[!");
    legacy.destroy();
  });

  it("adds a type class to exported HTML only for a preset", () => {
    const editor = createEditor(
      doc({ type: "callout", attrs: { type: "danger", color: "red" }, content: [p(text("Stop"))] }),
    );
    const html = serializeHtmlBody(editor.getJSON(), undefined, editor.schema);
    expect(html).toContain('class="callout-danger"');
    expect(html).toContain('data-type="danger"');
    editor.destroy();

    const legacy = createEditor(doc({ type: "callout", content: [p(text("Idea"))] }));
    const plain = serializeHtmlBody(legacy.getJSON(), undefined, legacy.schema);
    expect(plain).not.toContain("callout-");
    expect(plain).toContain("text-align:start");
    legacy.destroy();
  });

  it("turns a pasted admonition into a callout and leaves a plain quote ambiguous", async () => {
    expect(classifyMarkdownPaste("> [!WARNING]\n> Watch out")).toBe("markdown");
    expect(classifyMarkdownPaste("> hello")).toBe("ambiguous");

    await loadMarkdownManager();
    const editor = createEditor(doc(p()));
    const parsed = parseMarkdown(editor.extensionManager.extensions, "> [!WARNING]\n> Watch out");
    expect(parsed).toBeTruthy();
    const lifted = calloutsFromAdmonitions(parsed!);
    const callout = lifted.content?.find((node) => node.type === "callout");
    expect(callout?.attrs?.type).toBe("warning");
    expect(callout?.attrs?.color).toBe(CALLOUT_TYPE_COLOR.warning);
    editor.destroy();
  });
});
