// @vitest-environment node

import { describe, expect, it } from "vitest";
import { registerSerializer } from "./registry";
import { renderDocument } from "./serialize";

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

  it("runs an add-on serializer before rendering", () => {
    let called = false;
    const html = renderDocument(
      { type: "doc", content: [{ type: "banner", attrs: { label: "Hi" } }] },
      {
        addons: [
          {
            serializer() {
              called = true;
              registerSerializer("banner", {
                html: (node) => `<section>${String(node.attrs?.label ?? "")}</section>`,
              });
            },
          },
        ],
      },
    );
    expect(called).toBe(true);
    expect(html).toContain("<section>Hi</section>");
  });
});
