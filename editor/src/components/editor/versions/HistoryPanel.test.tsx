const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
Element.prototype.scrollIntoView ??= () => {};
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Editor as EditorInstance } from "@tiptap/core";
import axe from "axe-core";
import { useEffect, useMemo } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { Editor } from "@/components/editor/Editor";
import { useEditor } from "@/components/editor/useEditor";
import { editorExtensions } from "@/components/editor/reactExtensions";
import { HistoryPanel } from "./HistoryPanel";
import { versionsOf } from "./versionExtension";
import { createVersionExtensions } from "./versionExtension";
import { createMemoryVersionStore } from "./versionStore";
import type { VersionStorage } from "./versionTypes";

afterEach(() => cleanup());

function Harness({
  editable = true,
  storage: storageProp,
  onEditor,
}: {
  editable?: boolean;
  storage?: VersionStorage;
  onEditor: (editor: EditorInstance) => void;
}) {
  const storage = useMemo(() => storageProp ?? createMemoryVersionStore(), [storageProp]);
  const editor = useEditor({
    extensions: [
      ...editorExtensions,
      ...createVersionExtensions({
        storage,
        intervalMs: 0,
        snapshotOnCreate: false,
        getCurrentUser: () => ({ id: "ada", name: "Ada" }),
      }),
    ],
    content: "<p>Hello</p>",
    editable,
  });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return (
    <Editor editor={editor}>
      <HistoryPanel />
    </Editor>
  );
}

async function mount(editable = true) {
  let editor!: EditorInstance;
  render(<Harness editable={editable} onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(editor).toBeDefined());
  return editor;
}

describe("history panel", () => {
  it("previews a version, shows the diff, and restores it", async () => {
    const editor = await mount();
    await versionsOf(editor)!.save();
    editor.commands.insertContent(" world");
    fireEvent.click(screen.getByRole("button", { name: "History" }));
    fireEvent.click(await screen.findByRole("button", { name: /Ada/ }));
    expect((await screen.findByRole("region", { name: "Version preview" })).textContent).toContain("Hello");
    await waitFor(() => expect(document.querySelector("ins")?.textContent).toContain("world"));
    fireEvent.click(screen.getByRole("button", { name: "Restore" }));
    await waitFor(() => expect(editor.getText()).toBe("Hello"));
    expect(editor.commands.undo()).toBe(true);
    expect(editor.getText()).toContain("world");
  });

  it("names the selected version", async () => {
    const editor = await mount();
    await versionsOf(editor)!.save();
    fireEvent.click(screen.getByRole("button", { name: "History" }));
    fireEvent.click(await screen.findByRole("button", { name: /Untitled version/ }));
    fireEvent.change(screen.getByLabelText("Version name"), { target: { value: "Launch" } });
    fireEvent.click(screen.getByRole("button", { name: "Name this version" }));
    expect(await screen.findByRole("button", { name: /Launch/ })).toBeTruthy();
  });

  it("returns focus to History on Escape and hides restore while read-only", async () => {
    const editor = await mount();
    await versionsOf(editor)!.save();
    editor.setEditable(false);
    const open = screen.getByRole("button", { name: "History" });
    fireEvent.click(open);
    const panel = await screen.findByRole("region", { name: "Version history" });
    fireEvent.click(screen.getByRole("button", { name: /Ada/ }));
    expect((screen.getByRole("button", { name: "Restore" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(panel, { key: "Escape" });
    expect(screen.queryByRole("region", { name: "Version history" })).toBeNull();
    expect(document.activeElement).toBe(open);
  });

  it("has no serious axe violations while open", async () => {
    const editor = await mount();
    await versionsOf(editor)!.save();
    fireEvent.click(screen.getByRole("button", { name: "History" }));
    fireEvent.click(await screen.findByRole("button", { name: /Ada/ }));
    await screen.findByRole("region", { name: "Version preview" });
    const results = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } } });
    const serious = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
    expect(serious).toEqual([]);
  });

  it("K14 reuses the selected version JSON instead of reading it again on each live edit", async () => {
    const base = createMemoryVersionStore();
    let gets = 0;
    const storage: VersionStorage = {
      list: () => base.list(),
      get: async (id) => {
        gets += 1;
        return base.get(id);
      },
      save: (version) => base.save(version),
      delete: (id) => base.delete(id),
      checkout: (id) => base.checkout?.(id) ?? base.get(id),
    };
    let editor!: EditorInstance;
    render(<Harness storage={storage} onEditor={(instance) => (editor = instance)} />);
    await waitFor(() => expect(editor).toBeDefined());
    await versionsOf(editor)!.save();
    fireEvent.click(screen.getByRole("button", { name: "History" }));
    fireEvent.click(await screen.findByRole("button", { name: /Ada/ }));
    await screen.findByRole("region", { name: "Version preview" });
    expect(gets).toBe(1);

    editor.commands.focus();
    editor.commands.insertContent(" world");
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(gets).toBe(1);
  });

  it("K15 shows a message when naming a version fails", async () => {
    const base = createMemoryVersionStore();
    const storage: VersionStorage = {
      list: () => base.list(),
      get: (id) => base.get(id),
      save: async (version) => {
        if (version.name === "Broken") throw new Error("disk full");
        await base.save(version);
      },
      delete: (id) => base.delete(id),
    };
    let editor!: EditorInstance;
    render(<Harness storage={storage} onEditor={(instance) => (editor = instance)} />);
    await waitFor(() => expect(editor).toBeDefined());
    await versionsOf(editor)!.save();
    fireEvent.click(screen.getByRole("button", { name: "History" }));
    fireEvent.click(await screen.findByRole("button", { name: /Untitled version/ }));
    fireEvent.change(screen.getByLabelText("Version name"), { target: { value: "Broken" } });
    fireEvent.click(screen.getByRole("button", { name: "Name this version" }));
    expect(await screen.findByText("Couldn't save this version.")).toBeTruthy();
    expect(versionsOf(editor)!.getError()).toBe("disk full");
    expect(screen.queryByRole("button", { name: /Broken/ })).toBeNull();
  });
});
