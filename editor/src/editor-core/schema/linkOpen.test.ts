import type { Editor } from "@tiptap/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEditor, doc, p, text } from "@/test/editor";
import { linkOpenPluginKey } from "./linkOpen";

let editor: Editor | undefined;
let open: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  open = vi.spyOn(window, "open").mockImplementation(() => null);
});
afterEach(() => {
  editor?.destroy();
  open.mockRestore();
});

const linked = (href: string) => doc(p(text("before "), text("site", [{ type: "link", attrs: { href } }])));

/** Runs the plugin's click handler on the rendered anchor. */
function click(current: Editor, init: MouseEventInit = {}) {
  const anchor = current.view.dom.querySelector("a")!;
  const event = new MouseEvent("click", { button: 0, bubbles: true, cancelable: true, ...init });
  Object.defineProperty(event, "target", { value: anchor });
  const handler = linkOpenPluginKey.get(current.state)!.props.handleClick!;
  return handler.call(linkOpenPluginKey.get(current.state)!, current.view, 0, event);
}

describe("LinkOpen", () => {
  it("leaves a plain click to the caret while editing", () => {
    editor = createEditor(linked("https://example.com"));
    expect(click(editor)).toBe(false);
    expect(open).not.toHaveBeenCalled();
  });

  it("opens the link in a new tab on Ctrl or ⌘ click", () => {
    editor = createEditor(linked("https://example.com"));
    expect(click(editor, { ctrlKey: true })).toBe(true);
    expect(click(editor, { metaKey: true })).toBe(true);
    expect(open).toHaveBeenCalledTimes(2);
    expect(open).toHaveBeenCalledWith("https://example.com", "_blank", "noopener,noreferrer");
  });

  it("opens on a plain click while the editor is locked", () => {
    editor = createEditor(linked("https://example.com"));
    editor.commands.lockEditor("test");
    expect(click(editor)).toBe(true);
    expect(open).toHaveBeenCalledWith("https://example.com", "_blank", "noopener,noreferrer");
  });

  it("ignores a non-primary button", () => {
    editor = createEditor(linked("https://example.com"));
    expect(click(editor, { ctrlKey: true, button: 1 })).toBe(false);
    expect(open).not.toHaveBeenCalled();
  });
});
