import { readFileSync } from "node:fs";
import path from "node:path";
import type { JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { applyClipboardHtml, CLIPBOARD_FORMATTING_LOSSES } from "@/editor-core/paste/htmlPaste";
import { createEditor, doc, p } from "@/test/editor";

const fixtureDir = path.resolve(import.meta.dirname, "../../test/fixtures/paste");

function pasted(name: string) {
  const html = readFileSync(path.join(fixtureDir, `${name}.html`), "utf8");
  const editor = createEditor(doc(p()));
  try {
    return applyClipboardHtml(editor, html);
  } finally {
    editor.destroy();
  }
}

function blocks(json: JSONContent) {
  return (json.content ?? []).filter((node) => node.type !== "paragraph" || node.content?.length);
}

function textOf(node: JSONContent | undefined): string {
  if (!node) return "";
  if (node.type === "text") return node.text ?? "";
  return (node.content ?? []).map(textOf).join("");
}

function itemLabel(node: JSONContent) {
  const paragraph = node.content?.find((child) => child.type === "paragraph");
  return textOf(paragraph ?? node);
}

function types(nodes: JSONContent[]) {
  return nodes.map((node) => node.type);
}

function findAll(nodes: JSONContent[], type: string): JSONContent[] {
  const found: JSONContent[] = [];
  const walk = (node: JSONContent) => {
    if (node.type === type) found.push(node);
    for (const child of node.content ?? []) walk(child);
  };
  for (const node of nodes) walk(node);
  return found;
}

function links(nodes: JSONContent[]) {
  const hrefs: string[] = [];
  const walk = (node: JSONContent) => {
    for (const mark of node.marks ?? []) {
      if (mark.type === "link" && typeof mark.attrs?.href === "string") hrefs.push(mark.attrs.href);
    }
    for (const child of node.content ?? []) walk(child);
  };
  for (const node of nodes) walk(node);
  return hrefs;
}

describe("clipboard HTML fixtures", () => {
  it("records a formatting loss for every fixture", () => {
    const names = Object.keys(CLIPBOARD_FORMATTING_LOSSES);
    expect(names).toEqual([
      "google-docs",
      "word-desktop",
      "word-web",
      "notion",
      "confluence",
      "github-markdown",
      "github-code",
      "slack",
      "apple-notes",
      "web-page",
    ]);
    for (const name of names) expect(CLIPBOARD_FORMATTING_LOSSES[name as keyof typeof CLIPBOARD_FORMATTING_LOSSES].length).toBeGreaterThan(0);
  });

  it("keeps a Google Docs heading, bold, link, nested list, and image", () => {
    const content = blocks(pasted("google-docs"));
    expect(types(content)).toContain("heading");
    expect(content.find((node) => node.type === "heading")?.attrs?.level).toBe(1);
    expect(textOf(content.find((node) => node.type === "heading"))).toBe("Launch notes");
    expect(findAll(content, "text").some((node) => node.marks?.some((mark) => mark.type === "bold") && node.text === "Tuesday")).toBe(true);
    expect(links(content)).toContain("https://docs.google.com/document/d/e2e");
    expect(findAll(content, "listItem").map(itemLabel)).toEqual(expect.arrayContaining(["Checklist", "Nested item"]));
    expect(findAll(content, "image").map((node) => node.attrs?.src)).toContain("https://lh3.googleusercontent.com/docs-image.png");
  });

  it("keeps a Word desktop heading, link, nested list, numbered list, and image placeholder", () => {
    const content = blocks(pasted("word-desktop"));
    expect(textOf(content.find((node) => node.type === "heading"))).toBe("Quarterly update");
    expect(links(content)).toContain("https://example.com/word");
    expect(findAll(content, "text").some((node) => node.text === "context" && node.marks?.some((mark) => mark.type === "bold"))).toBe(true);
    const lists = findAll(content, "bulletList");
    expect(lists.length).toBeGreaterThan(0);
    expect(textOf(lists[0])).toContain("First");
    expect(textOf(lists[0])).toContain("Nested");
    expect(findAll(content, "orderedList").map(textOf).join("")).toContain("Numbered");
    const images = findAll(content, "image");
    expect(images).toHaveLength(1);
    expect(images[0]?.attrs?.src ?? null).toBeNull();
  });

  it("keeps a Word for the web heading, bold, nested list, and table", () => {
    const content = blocks(pasted("word-web"));
    expect(textOf(content.find((node) => node.type === "heading"))).toBe("Web heading");
    expect(findAll(content, "text").some((node) => node.text === "bold" && node.marks?.some((mark) => mark.type === "bold"))).toBe(true);
    expect(links(content)).toContain("https://word.office.com/note");
    expect(findAll(content, "listItem").map(itemLabel)).toEqual(expect.arrayContaining(["One", "Two"]));
    expect(findAll(content, "tableCell").map(textOf)).toEqual(expect.arrayContaining(["Cell", "B"]));
  });

  it("keeps a Notion heading, link, nested list, code, image, and toggle", () => {
    const content = blocks(pasted("notion"));
    expect(content.find((node) => node.type === "heading")?.attrs?.level).toBe(2);
    expect(textOf(content.find((node) => node.type === "heading"))).toBe("From Notion");
    expect(links(content)).toContain("https://www.notion.so/help");
    expect(findAll(content, "listItem").map(itemLabel)).toEqual(expect.arrayContaining(["Parent", "Child"]));
    expect(findAll(content, "codeBlock").map(textOf).join("")).toContain("const ready = true;");
    expect(findAll(content, "image").map((node) => node.attrs?.src)).toContain("https://www.notion.so/image.png");
    expect(content.map(textOf).join("")).toContain("Hidden line");
    // `<details><summary>` pastes as a toggle: the summary is its title, and a closed one stays closed.
    const toggle = content.find((node) => node.type === "toggle");
    expect(toggle?.attrs?.open).toBe(false);
    expect(toggle?.content?.map(textOf)).toEqual(["Toggle", "Hidden line"]);
  });

  it("keeps a Confluence heading, nested list, table, and code", () => {
    const content = blocks(pasted("confluence"));
    expect(textOf(content.find((node) => node.type === "heading"))).toBe("Release");
    expect(links(content)).toContain("https://example.atlassian.net/wiki/spaces/DOC/pages/1");
    expect(findAll(content, "listItem").map(itemLabel)).toEqual(expect.arrayContaining(["Ship", "Notes"]));
    expect(findAll(content, "tableCell").map(textOf)).toEqual(expect.arrayContaining(["Editor", "Ada"]));
    expect(findAll(content, "codeBlock").map(textOf).join("")).toContain("npm test");
  });

  it("keeps rendered GitHub markdown: heading, inline code, nested list, code block, and table", () => {
    const content = blocks(pasted("github-markdown"));
    expect(textOf(content.find((node) => node.type === "heading"))).toBe("blockcn");
    expect(links(content)).toContain("https://github.com/org/blockcn");
    expect(findAll(content, "text").some((node) => node.text === "pnpm test" && node.marks?.some((mark) => mark.type === "code"))).toBe(true);
    expect(findAll(content, "listItem").map(itemLabel)).toEqual(expect.arrayContaining(["Editor", "Core"]));
    expect(findAll(content, "codeBlock").map(textOf).join("")).toContain("export const ready = true;");
    expect(findAll(content, "tableHeader").map(textOf)).toEqual(["A", "B"]);
    expect(findAll(content, "tableCell").map(textOf)).toEqual(["1", "2"]);
  });

  it("turns a GitHub code-blob table into one code block", () => {
    const content = blocks(pasted("github-code"));
    expect(types(content)).toEqual(["codeBlock"]);
    expect(textOf(content[0])).toBe("const answer = 42;\nconsole.log(answer);");
    expect(findAll(content, "table")).toHaveLength(0);
  });

  it("keeps a Slack message, nested list, and code, and turns an emoji image into text", () => {
    const content = blocks(pasted("slack"));
    const plain = content.map(textOf).join("\n");
    expect(plain).toContain("Hello");
    expect(plain).toContain("team");
    expect(plain).toContain("wave");
    expect(links(content)).toContain("https://example.com/slack");
    expect(findAll(content, "listItem").map(itemLabel)).toEqual(expect.arrayContaining(["Milk", "Eggs", "Brown"]));
    expect(findAll(content, "codeBlock").map(textOf).join("")).toContain("line one");
    expect(findAll(content, "image")).toHaveLength(0);
  });

  it("keeps an Apple Notes heading, paragraph, nested list, and photo", () => {
    const content = blocks(pasted("apple-notes"));
    expect(textOf(content.find((node) => node.type === "heading"))).toBe("Grocery list");
    expect(content.map(textOf).join("")).toContain("Remember");
    expect(findAll(content, "text").some((node) => node.text === "milk" && node.marks?.some((mark) => mark.type === "bold"))).toBe(true);
    expect(links(content)).toContain("https://example.com/shop");
    expect(findAll(content, "listItem").map(itemLabel)).toEqual(expect.arrayContaining(["Milk", "Eggs", "Brown"]));
    expect(findAll(content, "image").map((node) => node.attrs?.src)).toContain("https://example.com/notes-photo.jpg");
  });

  it("keeps a web page heading, link, table, and image", () => {
    const content = blocks(pasted("web-page"));
    expect(textOf(content.find((node) => node.type === "heading"))).toBe("Quarterly results");
    expect(links(content)).toContain("https://example.com/report");
    expect(findAll(content, "tableHeader").map(textOf)).toEqual(["Region", "Total"]);
    expect(findAll(content, "tableCell").map(textOf)).toEqual(["North", "10", "South", "20"]);
    expect(findAll(content, "image").map((node) => node.attrs?.src)).toContain("https://example.com/chart.png");
  });
});
