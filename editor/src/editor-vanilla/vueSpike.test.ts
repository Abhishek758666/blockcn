import { afterEach, describe, expect, it } from "vitest";
import { useBlockcnEditor } from "../../../examples/vue/BlockcnEditor";

afterEach(() => {
  document.body.replaceChildren();
});

describe("Vue wrapper spike", () => {
  it("mounts on the Vue mounted hook and destroys before unmount", () => {
    let mountedHook = () => {};
    let unmountHook = () => {};
    const editor = useBlockcnEditor({
      onMounted: (hook) => {
        mountedHook = hook;
      },
      onBeforeUnmount: (hook) => {
        unmountHook = hook;
      },
    });
    const host = document.createElement("div");
    document.body.appendChild(host);
    editor.attach(host);
    expect(editor.editor).toBeNull();
    mountedHook();
    expect(editor.editor?.getText()).toBe("");
    expect(host.querySelector("[role='toolbar']")).toBeTruthy();
    unmountHook();
    expect(editor.editor).toBeNull();
    expect(host.childElementCount).toBe(0);
  });
});