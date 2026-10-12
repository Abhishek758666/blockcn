import { JSDOM } from "jsdom";

// A minimal browser-like global scope for headless Tiptap editors in a Node
// test environment.
const dom = new JSDOM("<!doctype html><html><body></body></html>", { pretendToBeVisual: true });
const { window } = dom;
const globals = globalThis as unknown as Record<string, unknown>;
for (const key of [
  "window",
  "document",
  "navigator",
  "Node",
  "Element",
  "HTMLElement",
  "Text",
  "DocumentFragment",
  "MutationObserver",
  "DOMParser",
  "getComputedStyle",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "Range",
  "Selection",
  "ClipboardEvent",
  "DragEvent",
  "KeyboardEvent",
  "MouseEvent",
  "Event",
  "CustomEvent",
]) {
  if (globals[key] === undefined) globals[key] = (window as unknown as Record<string, unknown>)[key];
}
