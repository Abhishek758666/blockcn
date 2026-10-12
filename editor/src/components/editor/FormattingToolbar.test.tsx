import { useEffect, type ComponentProps } from "react";

// jsdom's Range has no layout APIs. ProseMirror calls them while scrolling
// the selection into view and while the bubble menu measures its anchor.
const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { afterEach, expect, it } from "vitest";
import { Italic } from "lucide-react";
import { FormattingToolbar } from "@/components/editor/FormattingToolbar";
import { editorExtensions } from "@/editor-core/schema/extensions";

afterEach(() => {
  cleanup();
});

function Harness({
  onEditor,
  content = "<p>Hello world</p>",
  shouldShow,
}: {
  onEditor: (editor: Editor) => void;
  content?: string;
  shouldShow?: ComponentProps<typeof FormattingToolbar>["shouldShow"];
}) {
  const editor = useEditor({
    extensions: editorExtensions,
    content,
  });

  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);

  if (!editor) return null;
  return (
    <>
      <EditorContent editor={editor} />
      <FormattingToolbar editor={editor} shouldShow={shouldShow} />
    </>
  );
}

it("shows Bold as pressed without moving the selection", async () => {
  let editor: Editor | undefined;
  const onEditor = (instance: Editor) => {
    editor = instance;
  };

  const { unmount } = render(<Harness onEditor={onEditor} />);

  await waitFor(() => {
    expect(editor).toBeDefined();
  });

  editor!.commands.focus();
  editor!.commands.setTextSelection({ from: 1, to: 6 });

  const bold = await screen.findByRole("button", { name: "Bold" });
  const { from, to } = editor!.state.selection;

  fireEvent.mouseDown(bold);
  fireEvent.click(bold);

  await waitFor(() => {
    expect(bold.getAttribute("aria-pressed")).toBe("true");
  });
  expect(editor!.state.selection.from).toBe(from);
  expect(editor!.state.selection.to).toBe(to);
  expect(editor!.isActive("bold")).toBe(true);

  unmount();
  editor!.destroy();
});

it("uses a shouldShow override inside a node that hides the toolbar", async () => {
  let editor: Editor | undefined;
  const onEditor = (instance: Editor) => {
    editor = instance;
  };

  const { unmount } = render(
    <Harness
      onEditor={onEditor}
      content="<pre><code>const a = 1</code></pre>"
      shouldShow={() => true}
    />,
  );

  await waitFor(() => {
    expect(editor).toBeDefined();
  });

  editor!.commands.focus();
  editor!.commands.setTextSelection({ from: 1, to: 6 });

  expect(await screen.findByRole("button", { name: "Bold" })).toBeTruthy();

  unmount();
  editor!.destroy();
});

it("replaces the default controls with children", async () => {
  let editor: Editor | undefined;
  const onEditor = (instance: Editor) => {
    editor = instance;
  };

  function CustomHarness() {
    const instance = useEditor({
      extensions: editorExtensions,
      content: "<p>Hello world</p>",
    });
    useEffect(() => {
      if (instance) onEditor(instance);
    }, [instance]);
    if (!instance) return null;
    return (
      <>
        <EditorContent editor={instance} />
        <FormattingToolbar editor={instance} shouldShow={() => true}>
          <FormattingToolbar.MarkToggle mark="italic" icon={Italic} label="Italic" shortcut="Mod-I" />
        </FormattingToolbar>
      </>
    );
  }

  const { unmount } = render(<CustomHarness />);
  await waitFor(() => expect(editor).toBeDefined());
  expect(await screen.findByRole("button", { name: "Italic" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Bold" })).toBeNull();
  unmount();
  editor!.destroy();
});

it("stores a named color token, marks the swatch, and clears it from Default", async () => {
  let editor: Editor | undefined;
  const onEditor = (instance: Editor) => {
    editor = instance;
  };

  const { unmount } = render(<Harness onEditor={onEditor} />);
  await waitFor(() => expect(editor).toBeDefined());

  editor!.commands.focus();
  // focus() focuses the view on the next animation frame; if that lands
  // mid-test, ProseMirror re-reads the (collapsed) DOM selection. Wait for it.
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await waitFor(() => expect(editor!.isFocused).toBe(true));
  editor!.commands.setTextSelection({ from: 1, to: 6 });

  // Picking a swatch runs chain().focus(), which focuses the editor on the next
  // animation frame; the popover then closes on focus-outside. Follow that
  // sequence instead of racing the frame: pick, wait for the close, reopen.
  const openColors = async () => {
    fireEvent.mouseDown(await screen.findByRole("button", { name: "Text color" }));
    fireEvent.click(screen.getByRole("button", { name: "Text color" }));
    return screen.findByRole("button", { name: "Default" });
  };
  const waitForClose = () => waitFor(() => expect(screen.queryByRole("button", { name: "Default" })).toBeNull());

  await openColors();
  const red = screen.getByRole("button", { name: "Red" });
  expect(red.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(red);
  await waitFor(() => {
    expect(editor!.getAttributes("textStyle").color).toBe("var(--blockcn-text-red)");
  });
  await waitForClose();

  await openColors();
  expect(screen.getByRole("button", { name: "Red" }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Default" }));
  await waitFor(() => {
    expect(editor!.getAttributes("textStyle").color).toBeFalsy();
  });
  await waitForClose();

  expect((await openColors()).getAttribute("aria-pressed")).toBe("true");

  unmount();
  editor!.destroy();
});

it("accepts a custom highlight palette", async () => {
  let editor: Editor | undefined;
  const onEditor = (instance: Editor) => {
    editor = instance;
  };

  function CustomHarness() {
    const instance = useEditor({
      extensions: editorExtensions,
      content: "<p>Hello world</p>",
    });
    useEffect(() => {
      if (instance) onEditor(instance);
    }, [instance]);
    if (!instance) return null;
    return (
      <>
        <EditorContent editor={instance} />
        <FormattingToolbar editor={instance} shouldShow={() => true}>
          <FormattingToolbar.HighlightPicker
            colors={[{ name: "Moss", value: "var(--blockcn-highlight-green)", export: "#edf3ec" }]}
          />
        </FormattingToolbar>
      </>
    );
  }

  const { unmount } = render(<CustomHarness />);
  await waitFor(() => expect(editor).toBeDefined());
  editor!.commands.focus();
  editor!.commands.setTextSelection({ from: 1, to: 6 });

  fireEvent.mouseDown(await screen.findByRole("button", { name: "Highlight" }));
  fireEvent.click(screen.getByRole("button", { name: "Highlight" }));

  expect(screen.queryByRole("button", { name: "Red" })).toBeNull();
  fireEvent.click(await screen.findByRole("button", { name: "Moss" }));

  await waitFor(() => {
    expect(editor!.getAttributes("highlight").color).toBe("var(--blockcn-highlight-green)");
  });

  // Picking a swatch focuses the editor on the next frame, which closes the
  // popover (see the text color test). Wait for that, then reopen.
  await waitFor(() => expect(screen.queryByLabelText("Custom highlight color")).toBeNull());
  fireEvent.mouseDown(screen.getByRole("button", { name: "Highlight" }));
  fireEvent.click(screen.getByRole("button", { name: "Highlight" }));
  fireEvent.change(await screen.findByLabelText("Custom highlight color"), { target: { value: "#112233" } });
  await waitFor(() => {
    expect(editor!.getAttributes("highlight").color).toBe("#112233");
  });

  unmount();
  editor!.destroy();
});
