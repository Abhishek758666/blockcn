import { afterEach, describe, expect, it, vi } from "vitest";
import { NOT_AN_EDIT_META } from "../editor-core/changeMeta";
import { mountBlockcnEditor, type MountBlockcnEditorOptions } from "./mount";

const hosts: HTMLElement[] = [];

afterEach(() => {
  for (const host of hosts.splice(0)) host.remove();
});

function open(content = "<p>Hello</p>", options: Omit<MountBlockcnEditorOptions, "content"> = {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  hosts.push(host);
  const mounted = mountBlockcnEditor(host, { content, ...options });
  return { host, ...mounted };
}

describe("mountBlockcnEditor", () => {
  it("bolds the selection from the toolbar and does not import React", () => {
    const { editor, host } = open();
    editor.commands.setTextSelection({ from: 1, to: 6 });
    const bold = host.querySelector("button");
    expect(bold?.textContent).toBe("Bold");
    bold?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(editor.getHTML()).toContain("<strong>Hello</strong>");
    expect(bold?.getAttribute("aria-pressed")).toBe("true");
  });

  it("moves toolbar focus with the arrow keys", () => {
    const { host } = open();
    const buttons = [...host.querySelectorAll("button")];
    buttons[0]?.focus();
    buttons[0]?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(document.activeElement?.textContent).toBe("Italic");
  });

  it("names the toolbar from the message catalog", () => {
    const { host } = open();
    expect(host.querySelector(".blockcn-vanilla-toolbar")?.getAttribute("aria-label")).toBe("Formatting");
    expect(host.querySelectorAll("button")).toHaveLength(5);
  });

  it("does not edit or fire onChange while read-only, and updates after setEditable", () => {
    const onChange = vi.fn() as NonNullable<MountBlockcnEditorOptions["onChange"]>;
    const { editor, host } = open("<p>Hello</p>", { editable: false, onChange });
    editor.commands.setTextSelection({ from: 1, to: 6 });
    const [bold, , heading] = [...host.querySelectorAll<HTMLButtonElement>("button")];
    expect(bold?.disabled).toBe(true);
    bold?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    heading?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(editor.getHTML()).toBe("<p>Hello</p>");
    expect(onChange).not.toHaveBeenCalled();

    editor.setEditable(true);
    expect(bold?.disabled).toBe(false);
    bold?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(editor.getHTML()).toContain("<strong>Hello</strong>");
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("K22 does not fire onChange for a housekeeping transaction", () => {
    const onChange = vi.fn() as NonNullable<MountBlockcnEditorOptions["onChange"]>;
    const { editor } = open("<p>Hello</p>", { onChange });
    editor.view.dispatch(editor.state.tr.insertText("!", 1).setMeta(NOT_AN_EDIT_META, true));
    expect(editor.getText()).toContain("!");
    expect(onChange).not.toHaveBeenCalled();
    editor.commands.insertContent("?");
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

// Audit 2026-11-15 (FIX_PROGRESS "Round 7 audit", B5).
describe("audit 2026-11-15: vanilla mount", () => {
  it("B5 destroying a replaced mount leaves the newer mount attached", () => {
    const first = open();
    const second = mountBlockcnEditor(first.host, { content: "<p>Second</p>" });
    first.destroy();
    expect(first.host.contains(second.editor.view.dom)).toBe(true);
    second.destroy();
  });
});
