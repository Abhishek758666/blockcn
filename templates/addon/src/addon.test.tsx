import { useEffect } from "react";

// jsdom's Range has no layout APIs. ProseMirror calls them while the bubble menu measures its anchor.
const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;

import { readFileSync } from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Editor } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { afterEach, expect, it } from "vitest";
import { FormattingToolbar } from "@/components/editor/FormattingToolbar";
import { renderDocument } from "@/lib/export/serialize";
import { BannerButton, banner, bannerSlash, kit } from "./addon";

afterEach(() => {
  cleanup();
});

it("inserts a banner from the slash item", () => {
  const editor = new Editor({ extensions: kit.extensions, content: "<p></p>" });
  const item = bannerSlash.items.find((entry) => entry.id === "banner");
  expect(item).toBeDefined();
  item!.command(editor, { from: 1, to: 1 });
  expect(JSON.stringify(editor.getJSON())).toContain('"banner"');
  editor.destroy();
});

it("serializes a banner to an aside", () => {
  const html = renderDocument(
    {
      type: "doc",
      content: [
        {
          type: "banner",
          content: [{ type: "paragraph", content: [{ type: "text", text: "Hello" }] }],
        },
      ],
    },
    { addons: [banner] },
  );
  expect(html).toContain('data-banner=""');
  expect(html).toContain("Hello");
});

it("the toolbar button inserts a banner and joins the row", async () => {
  let editor: Editor | undefined;
  function Host() {
    const instance = useEditor({ extensions: kit.extensions, content: "<p>Hello</p>" });
    useEffect(() => {
      if (instance) editor = instance;
    }, [instance]);
    if (!instance) return null;
    return (
      <>
        <EditorContent editor={instance} />
        <FormattingToolbar editor={instance} shouldShow={() => true}>
          <FormattingToolbar.Bold />
          <BannerButton />
        </FormattingToolbar>
      </>
    );
  }
  const view = render(<Host />);
  await waitFor(() => expect(editor).toBeDefined());
  editor!.commands.focus();
  const bold = await screen.findByRole("button", { name: "Bold" });
  const button = screen.getByRole("button", { name: "Banner" });
  await waitFor(() => expect(bold.tabIndex).toBe(0));
  expect(button.tabIndex).toBe(-1);
  fireEvent.keyDown(bold, { key: "ArrowRight" });
  expect(document.activeElement).toBe(button);
  fireEvent.click(button);
  await waitFor(() => expect(JSON.stringify(editor!.getJSON())).toContain('"banner"'));
  view.unmount();
  editor!.destroy();
});

it("the registry entry points at files that exist", () => {
  const root = path.resolve(import.meta.dirname, "..");
  const entry = JSON.parse(readFileSync(path.join(root, "registry.json"), "utf8")) as {
    name: string;
    files: { path: string }[];
    registryDependencies: string[];
  };
  expect(entry.name).toBe("banner");
  expect(entry.registryDependencies).toContain("https://blockycn.vercel.app/r/editor-shell.json");
  for (const file of entry.files) readFileSync(path.join(root, file.path), "utf8");
});
