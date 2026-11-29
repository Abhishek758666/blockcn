const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render, waitFor } from "@testing-library/react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { Editor } from "@/components/editor/Editor";
import { useEditor } from "@/components/editor/useEditor";
import { editorExtensions } from "@/components/editor/reactExtensions";

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, "components/editor/editor.css"), "utf8");
const docs = readFileSync(join(here, "../../docs/content/docs/theming.mdx"), "utf8");

function cssVariables(source: string): Set<string> {
  return new Set([...source.matchAll(/--blockcn-[a-z0-9-]+/g)].map((match) => match[0]));
}

describe("theming", () => {
  it("documents every --blockcn variable and keeps raw colours in defaults", () => {
    const documented = new Set([...docs.matchAll(/`(--blockcn-[a-z0-9-]+)`/g)].map((match) => match[1]));
    const missing = [...cssVariables(css)].filter((name) => !documented.has(name));
    expect(missing).toEqual([]);
    const raw = css.split("\n").filter((line) => {
      if (!/#[0-9a-fA-F]{3,8}\b|rgb\(|hsl\(/.test(line)) return false;
      return !/^\s*--blockcn-[\w-]+\s*:/.test(line);
    });
    expect(raw).toEqual([]);
  });
});

afterEach(() => {
  cleanup();
});

function Harness({ onEditor }: { onEditor: (editor: EditorInstance) => void }) {
  const editor = useEditor({ extensions: editorExtensions, content: "<p>Hello</p>" });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return (
    <Editor.Root editor={editor} className="root-a" classNames={{ frame: "from-root", content: "content-slot" }}>
      <Editor.Frame className="frame-a" classNames="frame-b">
        <Editor.Content className="content-a" classNames="content-b" />
      </Editor.Frame>
    </Editor.Root>
  );
}

it("puts class names and data attributes on the root, frame, and content", async () => {
  let editor: EditorInstance | undefined;
  const view = render(<Harness onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(editor).toBeDefined());
  const root = view.container.querySelector("[data-blockcn-root]");
  const frame = view.container.querySelector("[data-blockcn-frame]");
  const content = view.container.querySelector("[data-blockcn-content]");
  expect(root?.className).toContain("root-a");
  expect(frame?.className).toContain("from-root");
  expect(frame?.className).toContain("frame-a");
  expect(frame?.className).toContain("frame-b");
  expect(content?.className).toContain("content-slot");
  expect(content?.className).toContain("content-a");
  expect(content?.className).toContain("content-b");
  view.unmount();
  editor!.destroy();
});
