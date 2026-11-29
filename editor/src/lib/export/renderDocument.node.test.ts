// @vitest-environment node

import { describe, expect, it } from "vitest";
import { renderDocument } from "./serialize";

const banner = { type: "doc", content: [{ type: "banner", attrs: { label: "Hi" } }] };

describe("renderDocument in Node", () => {
  it("returns HTML without a DOM", () => {
    expect(typeof globalThis.document).toBe("undefined");
    const html = renderDocument({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Server" }] },
        { type: "unknownBlock", attrs: { original: { type: "widget" } } },
      ],
    });
    expect(html).toContain("<p");
    expect(html).toContain("Server");
    expect(html).toContain("Unsupported block");
  });

  it("uses the add-on's serializers for this render only", () => {
    const html = renderDocument(banner, {
      addons: [{ serializers: { banner: { html: (node) => `<section>${String(node.attrs?.label ?? "")}</section>` } } }],
    });
    expect(html).toContain("<section>Hi</section>");
    expect(renderDocument(banner)).not.toContain("<section>");
  });
});
