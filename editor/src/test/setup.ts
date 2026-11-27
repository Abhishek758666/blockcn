// Shared jsdom test setup (vitest.config.ts setupFiles).
const { loadMarkdownManager } = await import("@/editor-core/markdown/manager");
await loadMarkdownManager();

// jsdom has no layout: scrolling APIs log "Not implemented" on every call.
if (typeof window !== "undefined") {
  window.scrollBy = () => {};
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView ??= () => {};
  // Excalidraw probes canvas support; jsdom only has it with the `canvas` package.
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement["getContext"];
  // Radix measures tooltip and popover arrows with ResizeObserver, which jsdom lacks.
  // Files that need a working observer still install their own.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// vmThreads runs each file in its own VM context; Node's web-stream classes
// aren't copied into it, but fetch/Response bodies (and the AI transport
// tests) need them.
if (typeof globalThis.ReadableStream === "undefined") {
  const specifier = "node:stream/web";
  const web = (await import(/* @vite-ignore */ specifier)) as Record<string, unknown>;
  for (const name of ["ReadableStream", "WritableStream", "TransformStream", "TextDecoderStream", "TextEncoderStream"]) {
    if (!(name in globalThis)) Object.assign(globalThis, { [name]: web[name] });
  }
}
