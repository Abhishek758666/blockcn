import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { createMentionExtensions } from "@/components/editor/addons/mentions";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { serializeHtmlBody } from "@/lib/export/serialize";
import { mentionColor, mentionExportStyle } from "./mentionColor";

const editors: Editor[] = [];

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

describe("mention colors", () => {
  it("gives the same person one color and different people different colors", () => {
    expect(mentionColor("ada")).toBe(mentionColor("ada"));
    const colors = ["ada", "grace", "katherine", "alan"].map((id) => mentionColor(id));
    expect(new Set(colors).size).toBeGreaterThan(1);
  });

  it("paints the mention in the editor and in exported HTML", () => {
    const editor = new Editor({
      extensions: [...createEditorExtensions(), ...createMentionExtensions({ fetchMentions: () => [] })],
      content: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              { type: "mention", attrs: { id: "ada", label: "Ada" } },
              { type: "text", text: " " },
              { type: "mention", attrs: { id: "grace", label: "Grace" } },
            ],
          },
        ],
      },
    });
    editors.push(editor);
    const html = editor.getHTML();
    expect(html).toContain(`data-color="${mentionColor("ada")}"`);
    expect(html).toContain(`data-color="${mentionColor("grace")}"`);
    expect(html).toContain("@Ada");
    const exported = serializeHtmlBody(editor.getJSON(), [], editor.schema);
    expect(exported).toContain(`data-color="${mentionColor("ada")}"`);
    expect(exported).toContain(`style="${mentionExportStyle("ada")}"`);
    expect(exported).toContain(`style="${mentionExportStyle("grace")}"`);
    expect(mentionExportStyle("ada")).toContain("color:#d44c47");
    expect(mentionExportStyle("grace")).toContain("color:#9065b0");
    expect(exported).toContain("@Grace");
  });
});
