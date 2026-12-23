import { act, cleanup, render, waitFor } from "@testing-library/react";
import { useRef } from "react";
import type { JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { excalidrawExtensions } from "@/components/editor/excalidrawExtensions";
import { editorExtensions } from "@/editor-core/schema/extensions";
import { useExcalidrawScene, type ExcalidrawSceneController } from "./hooks";

let rendering = false;
let refreshedDuringRender = false;
const refresh = vi.fn(() => {
  if (rendering) refreshedDuringRender = true;
});

vi.mock("@excalidraw/excalidraw", () => ({
  Excalidraw: ({
    excalidrawAPI,
  }: {
    excalidrawAPI?: (api: { refresh: () => void }) => void;
  }) => {
    // The real package calls this from the class constructor, before mount.
    rendering = true;
    excalidrawAPI?.({ refresh });
    rendering = false;
    return <div className="excalidraw" />;
  },
}));

vi.mock("@excalidraw/excalidraw/index.css", () => ({}));

type Entry = { isIntersecting: boolean; target: Element };
type MockObserver = {
  callback: (entries: Entry[]) => void;
  targets: Element[];
};

let observers: MockObserver[] = [];

class MockIntersectionObserver {
  targets: Element[] = [];
  callback: (entries: Entry[]) => void;
  constructor(callback: (entries: Entry[]) => void) {
    this.callback = callback;
    observers.push({ callback, targets: this.targets });
  }
  observe(target: Element) {
    this.targets.push(target);
  }
  disconnect() {
    observers = observers.filter((item) => item.callback !== this.callback);
  }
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

function Harness({ content }: { content: JSONContent }) {
  const editor = useEditor({
    extensions: [...editorExtensions, ...excalidrawExtensions],
    content,
  });
  useEffect(() => () => editor?.destroy(), [editor]);
  return editor ? <EditorContent editor={editor} /> : null;
}

beforeEach(() => {
  observers = [];
  refresh.mockClear();
  rendering = false;
  refreshedDuringRender = false;
  vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function BindDuringRender({
  updateScene,
  onDuringRender,
}: {
  updateScene: () => void;
  onDuringRender: (calls: number) => void;
}) {
  const scene = useExcalidrawScene({
    sceneJson: '{"elements":[{"id":"a"}],"appState":{},"files":{}}',
    onPersist: () => {},
  });
  const once = useRef(false);
  if (!once.current) {
    once.current = true;
    scene.flush();
    scene.bindApi({
      getFiles: () => ({}),
      addFiles: () => {},
      updateScene,
    } as unknown as Parameters<ExcalidrawSceneController["bindApi"]>[0]);
    onDuringRender(0);
  }
  return null;
}

describe("Excalidraw scene bind", () => {
  it("applies a flushed scene after the canvas mounts, not inside bindApi", async () => {
    const updateScene = vi.fn();
    let duringRender = -1;
    render(
      <BindDuringRender
        updateScene={updateScene}
        onDuringRender={() => {
          duringRender = updateScene.mock.calls.length;
        }}
      />,
    );
    expect(duringRender).toBe(0);
    await waitFor(() => expect(updateScene).toHaveBeenCalled());
  });
});

describe("ExcalidrawBlock canvas mount", () => {
  it("refreshes the canvas only after Excalidraw has mounted", async () => {
    const view = render(
      <Harness content={{ type: "doc", content: [{ type: "excalidrawBlock" }] }} />,
    );
    await waitFor(() =>
      expect(view.container.querySelector(".excalidraw-block [data-lazy-mount='placeholder']")).not.toBeNull(),
    );

    intersect(true);
    await waitFor(() => expect(view.container.querySelector(".excalidraw")).not.toBeNull());
    expect(refreshedDuringRender).toBe(false);
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });
});
