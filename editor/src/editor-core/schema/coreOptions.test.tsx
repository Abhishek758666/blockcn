import { useEffect, useState } from "react";

const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;

import { Slice } from "@tiptap/pm/model";
import { Editor, type JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FormattingToolbar } from "@/components/editor/FormattingToolbar";
import { defaultSideMenuItems } from "@/components/editor/sideMenuItems";
import { createBlockcnEditor } from "@/editor-core/addon";
import { availableSlashCategories, type SlashCategory } from "@/editor-core/slash/items";
import { headingLevelsOf } from "@/editor-core/schema/coreAvailability";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import type { CoreOptions } from "@/editor-core/schema/coreOptions";
import { serializeHtmlBody, serializeHtmlDocument } from "@/lib/export/serialize";

const paragraph = { type: "paragraph", content: [{ type: "text", text: "Hello" }] };

function open(core: CoreOptions, content: JSONContent = { type: "doc", content: [paragraph] }) {
  return new Editor({ extensions: createEditorExtensions({ core }), content });
}

function slashIds(editor: Editor): string[] {
  const slash = editor.extensionManager.extensions.find((entry) => entry.name === "slashCommand");
  const categories = (slash?.options as { categories?: SlashCategory[] } | undefined)?.categories ?? [];
  return availableSlashCategories(categories, editor).flatMap((category) => category.items.map((item) => item.id));
}

function turnIntoIds(editor: Editor): string[] {
  const node = editor.state.doc.firstChild;
  if (!node) return [];
  const block = { node, pos: 0, end: node.nodeSize };
  const menu = defaultSideMenuItems({ turnInto: editor.storage.editorCommands?.turnInto ?? [] });
  const parent = menu.find((item) => item.id === "turn-into");
  return (parent?.items ?? []).filter((item) => item.when?.(editor, block) ?? true).map((item) => item.id);
}

function paste(editor: Editor, plain: string) {
  const data = {
    files: [],
    types: ["text/plain"],
    getData: (type: string) => (type === "text/plain" ? plain : ""),
  } as unknown as DataTransfer;
  return (
    editor.view.someProp("handlePaste", (handler) =>
      handler(editor.view, { clipboardData: data } as ClipboardEvent, Slice.empty),
    ) ?? false
  );
}

const KEYS: {
  key: keyof CoreOptions;
  node?: string;
  mark?: string;
  extension?: string;
  slash?: string;
  turnInto?: string;
  toolbar?: string;
}[] = [
  { key: "heading", node: "heading", slash: "heading1", turnInto: "heading1" },
  { key: "callout", node: "callout", slash: "callout", turnInto: "callout" },
  { key: "toggle", node: "toggle", slash: "toggle", turnInto: "toggle" },
  { key: "codeBlock", node: "codeBlock", slash: "codeBlock", turnInto: "codeBlock" },
  { key: "taskList", node: "taskList", slash: "taskList", turnInto: "taskList" },
  { key: "blockquote", node: "blockquote", slash: "blockquote", turnInto: "blockquote" },
  { key: "horizontalRule", node: "horizontalRule", slash: "horizontalRule" },
  { key: "bulletList", node: "bulletList", slash: "bulletList", turnInto: "bulletList" },
  { key: "orderedList", node: "orderedList", slash: "orderedList", turnInto: "orderedList" },
  { key: "color", extension: "color", toolbar: "Text color" },
  { key: "highlight", mark: "highlight", toolbar: "Highlight" },
  { key: "textAlign", extension: "textAlign", toolbar: "Align start" },
  { key: "subscript", mark: "subscript", toolbar: "Subscript" },
  { key: "superscript", mark: "superscript", toolbar: "Superscript" },
];

function Harness({
  core,
  onEditor,
}: {
  core: CoreOptions;
  onEditor: (editor: Editor) => void;
}) {
  const [extensions] = useState(() => createEditorExtensions({ core }));
  const editor = useEditor({ extensions, content: "<p>Hello world</p>" });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  if (!editor) return null;
  return (
    <>
      <EditorContent editor={editor} />
      <FormattingToolbar editor={editor} />
    </>
  );
}

afterEach(() => {
  cleanup();
});

describe("core option", () => {
  it.each(KEYS)("$key is absent from the schema, slash menu, and toolbar", async (entry) => {
    const editor = open({ [entry.key]: false });
    if (entry.node) expect(editor.schema.nodes[entry.node]).toBeUndefined();
    if (entry.mark) expect(editor.schema.marks[entry.mark]).toBeUndefined();
    if (entry.extension) {
      expect(editor.extensionManager.extensions.some((item) => item.name === entry.extension)).toBe(false);
    }
    if (entry.key === "color") expect(editor.schema.marks.textStyle).toBeUndefined();
    if (entry.key === "textAlign") expect(editor.schema.nodes.paragraph.spec.attrs?.textAlign).toBeUndefined();
    const slash = slashIds(editor);
    const turnInto = turnIntoIds(editor);
    if (entry.slash) expect(slash).not.toContain(entry.slash);
    if (entry.turnInto) expect(turnInto).not.toContain(entry.turnInto);
    if (entry.key === "heading") expect(slash.some((id) => id.startsWith("heading"))).toBe(false);
    if (entry.key === "color") {
      const block = { node: editor.state.doc.firstChild!, pos: 0, end: editor.state.doc.firstChild!.nodeSize };
      const color = defaultSideMenuItems().find((item) => item.id === "color");
      expect(color?.when?.(editor, block)).toBe(false);
    }
    editor.destroy();

    if (!entry.toolbar) return;
    let toolbarEditor: Editor | undefined;
    const view = render(
      <Harness
        core={{ [entry.key]: false }}
        onEditor={(instance) => {
          toolbarEditor = instance;
        }}
      />,
    );
    await waitFor(() => expect(toolbarEditor).toBeDefined());
    toolbarEditor!.commands.focus();
    toolbarEditor!.commands.setTextSelection({ from: 1, to: 6 });
    await screen.findByRole("button", { name: "Bold" });
    expect(screen.queryByRole("button", { name: entry.toolbar })).toBeNull();
    view.unmount();
    toolbarEditor!.destroy();
  });

  it("heading levels 1–6 are in the schema, slash menu, and Turn into", async () => {
    const editor = open(
      { heading: { levels: [1, 2, 3, 4, 5, 6] } },
      {
        type: "doc",
        content: [1, 2, 3, 4, 5, 6].map((level) => ({
          type: "heading",
          attrs: { level },
          content: [{ type: "text", text: `H${level}` }],
        })),
      },
    );
    expect(headingLevelsOf(editor)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(editor.getJSON().content?.map((node) => node.attrs?.level)).toEqual([1, 2, 3, 4, 5, 6]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const slash = slashIds(editor);
    const turnInto = turnIntoIds(editor);
    for (const level of [1, 2, 3, 4, 5, 6]) {
      expect(slash).toContain(`heading${level}`);
      expect(turnInto).toContain(`heading${level}`);
    }
    expect(editor.commands.setHeading({ level: 7 as never })).toBe(false);
    editor.destroy();
  });

  it("a document with a disabled callout round-trips through getJSON()", () => {
    const callout: JSONContent = {
      type: "callout",
      attrs: { emoji: "💡", color: "yellow" },
      content: [{ type: "paragraph", content: [{ type: "text", text: "Note" }] }],
    };
    const editor = open({ callout: false }, { type: "doc", content: [callout] });
    expect(editor.state.doc.firstChild?.type.name).toBe("unknownBlock");
    expect(editor.getJSON().content?.[0]).toEqual(callout);
    const html = serializeHtmlBody(editor.getJSON(), [], editor.schema);
    expect(html).not.toContain("<aside");
    expect(html).toContain("Note");
    editor.destroy();
  });

  it("createBlockcnEditor forwards core", () => {
    const kit = createBlockcnEditor({ preset: "core", core: { toggle: false, subscript: false } });
    const editor = new Editor({ extensions: kit.extensions, content: paragraph });
    expect(editor.schema.nodes.toggle).toBeUndefined();
    expect(editor.schema.marks.subscript).toBeUndefined();
    expect(editor.schema.nodes.paragraph).toBeTruthy();
    editor.destroy();
  });

  it("configures task list nesting and drops text-align on a disabled heading", () => {
    const editor = open({ taskList: { nested: false }, heading: false });
    const taskItem = editor.extensionManager.extensions.find((entry) => entry.name === "taskItem");
    expect(taskItem?.options.nested).toBe(false);
    const align = editor.extensionManager.extensions.find((entry) => entry.name === "textAlign");
    expect(align?.options.types).toEqual(["paragraph", "blockquote", "callout", "listItem", "taskItem"]);
    editor.destroy();
  });

  it("removing both lists also removes listItem", () => {
    const editor = open({ bulletList: false, orderedList: false });
    expect(editor.schema.nodes.bulletList).toBeUndefined();
    expect(editor.schema.nodes.orderedList).toBeUndefined();
    expect(editor.schema.nodes.listItem).toBeUndefined();
    editor.destroy();
  });

  it("markdown paste rules for a disabled block do not create that block", () => {
    const quote = open({ blockquote: false });
    quote.commands.focus("end");
    expect(paste(quote, "# Title\n\n> quoted\n\n- item")).toBe(true);
    expect(JSON.stringify(quote.getJSON())).not.toContain("blockquote");
    quote.destroy();

    const rule = open({ horizontalRule: false });
    rule.commands.focus("end");
    expect(paste(rule, "# Title\n\n---\n\n- item")).toBe(true);
    expect(JSON.stringify(rule.getJSON())).not.toContain("horizontalRule");
    rule.destroy();

    const tasks = open({ taskList: false });
    tasks.commands.focus("end");
    expect(paste(tasks, "# Title\n\n- [ ] task\n\n- item")).toBe(true);
    expect(JSON.stringify(tasks.getJSON())).not.toContain("taskList");
    tasks.destroy();

    const code = open({ codeBlock: false });
    code.commands.focus("end");
    const fence = "```js\nconst a = 1;\n```";
    // The code-block paste rule is not installed, so the editor does not take the paste.
    expect(paste(code, fence)).toBe(false);
    expect(JSON.stringify(code.getJSON())).not.toContain("codeBlock");
    expect(JSON.stringify(code.getJSON())).not.toContain("codeBlock");
    code.destroy();
  });

  it("aligns a quote and a list item, and exports start when unaligned", () => {
    const editor = open({});
    const types = editor.extensionManager.extensions.find((entry) => entry.name === "textAlign")?.options.types;
    expect(types).toEqual(["heading", "paragraph", "blockquote", "callout", "listItem", "taskItem"]);
    editor.commands.setContent({
      type: "doc",
      content: [
        { type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: "quoted" }] }] },
        {
          type: "bulletList",
          content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "item" }] }] }],
        },
      ],
    });
    editor.commands.setTextSelection(2);
    expect(editor.can().setTextAlign("center")).toBe(true);
    expect(editor.commands.setTextAlign("center")).toBe(true);
    expect(editor.getJSON().content?.[0]?.attrs?.textAlign).toBe("center");
    let itemPos = 1;
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === "listItem") itemPos = pos + 2;
    });
    editor.commands.setTextSelection(itemPos);
    expect(editor.can().setTextAlign("end")).toBe(true);
    expect(editor.commands.setTextAlign("end")).toBe(true);
    const html = serializeHtmlBody(editor.getJSON(), [], editor.schema);
    expect(html).toMatch(/<blockquote style="[^"]*text-align:center/);
    expect(html).toMatch(/<li style="[^"]*text-align:end/);
    editor.commands.setContent({ type: "doc", content: [{ type: "codeBlock", content: [{ type: "text", text: "x" }] }] });
    editor.commands.setTextSelection(1);
    expect(editor.can().setTextAlign("center")).toBe(false);
    editor.destroy();

    const plain = open({}, {
      type: "doc",
      content: [{ type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: "q" }] }] }],
    });
    const body = serializeHtmlBody(plain.getJSON(), [], plain.schema);
    expect(body).toMatch(/<blockquote style="[^"]*text-align:start/);
    const rtl = serializeHtmlDocument(plain.getJSON(), "T", [], plain.schema, "rtl");
    expect(rtl).toContain('dir="rtl"');
    expect(rtl).toMatch(/<blockquote style="[^"]*text-align:start/);
    plain.destroy();

    const trimmed = open({ bulletList: false, orderedList: false, taskList: false, callout: false, blockquote: false });
    expect(trimmed.extensionManager.extensions.find((entry) => entry.name === "textAlign")?.options.types).toEqual([
      "heading",
      "paragraph",
    ]);
    trimmed.destroy();
  });
});
