// @vitest-environment node

import { describe, expect, it } from "vitest";
import { savedDocument, savedDocumentHtml } from "../../../../examples/ssr/render-saved.ts";
import { renderDocument } from "./serialize";

describe("renderDocument for every add-on", () => {
  it("renders each add-on block in Node, with no DOM globals", () => {
    expect(typeof globalThis.document).toBe("undefined");
    expect(typeof globalThis.window).toBe("undefined");
    const html = savedDocumentHtml();
    expect(html).toContain("Notes");
    expect(html).toContain('class="mention"');
    expect(html).toContain("@Ada");
    expect(html).toContain("E=mc^2");
    expect(html).toContain("<img");
    expect(html).toContain("<video");
    expect(html).toContain("<audio");
    expect(html).toContain("Notes");
    expect(html).toContain("example.com");
    expect(html).toContain('data-type="embedFrame"');
    expect(html).toContain("Drawing");
    expect(html).toContain("a^2+b^2");
    expect(html).toContain("Left");
    expect(html).toContain("Right");
    expect(html).toContain("<nav");
    expect(html).toContain("<table");
    expect(html).toContain("<th");
    const bare = renderDocument(savedDocument);
    expect(bare).toContain("@Ada");
    expect(bare).not.toContain("<img");
    expect(bare).not.toContain("display:flex");
    expect(bare).not.toContain("a^2+b^2");
  });
});
