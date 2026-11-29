import { act, cleanup, render, waitFor } from "@testing-library/react";
import type { Editor, JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { excalidrawExtensions } from "@/components/editor/excalidrawExtensions";
import { createMediaExtensions } from "@/components/editor/mediaExtensions";
import { mathExtensions } from "@/components/editor/addons/math";
import { editorExtensions } from "@/editor-core/schema/extensions";

type Entry = { isIntersecting: boolean; target: Element };
type MockObserver = {
  callback: (entries: Entry[]) => void;
  targets: Element[];
  observe: (target: Element) => void;
  disconnect: () => void;
};

let observers: MockObserver[] = [];

class MockIntersectionObserver {
  targets: Element[] = [];
  constructor(callback: (entries: Entry[]) => void) {
    const observer: MockObserver = {
      callback,
      targets: this.targets,
      observe: (target) => {
        this.targets.push(target);
      },
      disconnect: () => {
        observers = observers.filter((item) => item !== observer);
      },
    };
    this.observe = observer.observe;
    this.disconnect = observer.disconnect;
    observers.push(observer);
  }
  observe: (target: Element) => void = () => {};
  disconnect: () => void = () => {};
  unobserve() {}
  takeRecords() {
    return [];
  }
}

function intersect(on: boolean) {
  act(() => {
    for (const observer of [...observers]) {
      observer.callback(observer.targets.map((target) => ({ isIntersecting: on, target })));
    }
  });
}

const sample: JSONContent = {
  type: "doc",
  content: [
    { type: "image", attrs: { src: "https://example.com/a.png", alt: "A chart" } },
    { type: "videoBlock", attrs: { src: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" } },
    {
      type: "fileBlock",
      attrs: { src: "https://example.com/report.pdf", name: "report.pdf", mimeType: "application/pdf" },
    },
    { type: "embedFrame", attrs: { src: "https://example.com/widget" } },
    { type: "linkBlock", attrs: { src: "https://example.com/page" } },
    { type: "blockMath", attrs: { latex: "E=mc^2" } },
  ],
};

function Harness({ content, onEditor }: { content: JSONContent; onEditor?: (editor: Editor) => void }) {
  const editor = useEditor({
    extensions: [
      ...editorExtensions,
      ...createMediaExtensions({ embedAllowlist: ["example.com"] }),
      ...excalidrawExtensions,
      ...mathExtensions,
    ],
    content,
  });
  useEffect(() => {
    if (editor) onEditor?.(editor);
    return () => editor?.destroy();
  }, [editor, onEditor]);
  return editor ? <EditorContent editor={editor} /> : null;
}

beforeEach(() => {
  observers = [];
  vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(performance, "memory");
});

describe("Q6 lazy node views", () => {
  it("shows a sized placeholder until the block intersects, then keeps it mounted", async () => {
    const view = render(<Harness content={sample} />);
    await waitFor(() => expect(view.container.querySelectorAll("[data-lazy-mount='placeholder']").length).toBeGreaterThan(0));
    expect(view.container.querySelector("img")).toBeNull();
    expect(view.container.querySelector("iframe")).toBeNull();
    expect(view.container.querySelector("video")).toBeNull();
    expect(view.container.querySelector(".katex, [data-katex-pending]")).toBeNull();
    const placeholder = view.container.querySelector("[data-lazy-mount='placeholder']");
    expect(placeholder).not.toBeNull();

    intersect(true);
    await waitFor(() => expect(view.container.querySelector("img")?.getAttribute("src")).toBe("https://example.com/a.png"));
    expect(view.container.querySelectorAll("iframe").length).toBeGreaterThanOrEqual(2);
    const pdf = view.container.querySelector("iframe[title='PDF preview']");
    expect(pdf?.getAttribute("sandbox")).toBe("allow-popups allow-downloads");
    expect(pdf?.getAttribute("referrerpolicy")).toBe("no-referrer");
    const embed = view.container.querySelector("iframe[title='Embedded page']");
    expect(embed?.getAttribute("sandbox")).toBe("allow-scripts allow-presentation allow-popups");
    expect(embed?.getAttribute("sandbox")).not.toContain("allow-same-origin");
    expect(embed?.getAttribute("referrerpolicy")).toBe("no-referrer");
    const video = view.container.querySelector("iframe[title='YouTube video']");
    expect(video?.getAttribute("referrerpolicy")).toBe("strict-origin-when-cross-origin");
    expect(view.container.querySelector("a[aria-label='Open file']")?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(view.container.querySelector("a[aria-label='Open link']")?.getAttribute("rel")).toBe("noopener noreferrer");
    await waitFor(() => expect(view.container.querySelector("[data-katex-pending], .katex")).not.toBeNull());

    intersect(false);
    expect(view.container.querySelector("img")).not.toBeNull();
  });

  it("drops a hidden view when the heap is under pressure", async () => {
    const view = render(<Harness content={sample} />);
    await waitFor(() => expect(view.container.querySelector("[data-lazy-mount='placeholder']")).not.toBeNull());
    intersect(true);
    await waitFor(() => expect(view.container.querySelector("img")).not.toBeNull());
    Object.defineProperty(performance, "memory", {
      configurable: true,
      value: { usedJSHeapSize: 95, jsHeapSizeLimit: 100 },
    });
    intersect(false);
    await waitFor(() => expect(view.container.querySelector("img")).toBeNull());
    expect(view.container.querySelector("[data-lazy-mount='placeholder']")).not.toBeNull();
  });

  it("still exports nodes that have not been mounted", async () => {
    let editor: Editor | undefined;
    const view = render(<Harness content={sample} onEditor={(instance) => (editor = instance)} />);
    await waitFor(() => expect(view.container.querySelector("[data-lazy-mount='placeholder']")).not.toBeNull());
    expect(editor).toBeDefined();
    const json = JSON.stringify(editor?.getJSON());
    expect(json).toContain("https://example.com/a.png");
    expect(json).toContain("https://example.com/report.pdf");
    expect(json).toContain("E=mc^2");
    expect(view.container.querySelector("img")).toBeNull();
  });

  it("leaves a drawing as a placeholder and still exports its node", async () => {
    let editor: Editor | undefined;
    const view = render(
      <Harness content={{ type: "doc", content: [{ type: "excalidrawBlock" }] }} onEditor={(instance) => (editor = instance)} />,
    );
    await waitFor(() => expect(view.container.querySelector(".excalidraw-block [data-lazy-mount='placeholder']")).not.toBeNull());
    expect(view.container.textContent).not.toContain("Loading Excalidraw");
    expect(JSON.stringify(editor?.getJSON())).toContain("excalidrawBlock");
  });

  it("keeps 200 images and 50 drawings as placeholders on the first paint", async () => {
    const content: JSONContent = {
      type: "doc",
      content: [
        ...Array.from({ length: 200 }, (_, index) => ({
          type: "image",
          attrs: { src: `https://example.com/img-${index}.png`, width: 640 },
        })),
        ...Array.from({ length: 50 }, () => ({ type: "excalidrawBlock" })),
      ],
    };
    const started = performance.now();
    const view = render(<Harness content={content} />);
    await waitFor(() => expect(view.container.querySelectorAll("[data-lazy-mount='placeholder']").length).toBe(250));
    const elapsed = performance.now() - started;
    console.log(`Q6 after render ${elapsed.toFixed(0)} ms, images ${view.container.querySelectorAll("img").length}`);
    expect(view.container.querySelector("img")).toBeNull();
    expect(view.container.textContent).not.toContain("Loading Excalidraw");
  });
});
