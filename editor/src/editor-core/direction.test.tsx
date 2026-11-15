import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { useDirection } from "@/components/editor/useDirection";
import { createEditor, doc, p } from "@/test/editor";

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("dir");
});

function Probe({ editor }: { editor: Editor }) {
  return <span data-testid="dir">{useDirection(editor)}</span>;
}

describe("R15: useDirection", () => {
  it("re-reads once the editor's element is in the page (after mount)", async () => {
    const editor = createEditor(doc(p()));
    const host = document.createElement("div");
    host.dir = "rtl";
    document.body.appendChild(host);
    // The probe renders before the editor's element is attached, as with EditorContent mounting later.
    function AttachOnMount() {
      return <Probe editor={editor} />;
    }
    render(<AttachOnMount />);
    expect(screen.getByTestId("dir").textContent).toBe("ltr");
    // EditorContent attaches the editor's element during the same commit; no dir attribute changes.
    host.appendChild(editor.view.dom);
    await waitFor(() => expect(screen.getByTestId("dir").textContent).toBe("rtl"));
    editor.destroy();
    host.remove();
  });

  it("follows dir changes on the page or around the editor", async () => {
    const editor = createEditor(doc(p()));
    const host = document.createElement("div");
    host.appendChild(editor.view.dom);
    document.body.appendChild(host);
    render(<Probe editor={editor} />);
    expect(screen.getByTestId("dir").textContent).toBe("ltr");
    act(() => document.documentElement.setAttribute("dir", "rtl"));
    await waitFor(() => expect(screen.getByTestId("dir").textContent).toBe("rtl"));
    act(() => host.setAttribute("dir", "ltr"));
    await waitFor(() => expect(screen.getByTestId("dir").textContent).toBe("ltr"));
    editor.destroy();
    host.remove();
  });
});
