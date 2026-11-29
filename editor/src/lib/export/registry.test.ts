import { Editor } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { excalidraw } from "../../components/editor/excalidrawAddon";
import { createBlockcnEditor, defineAddon } from "../../editor-core/addon";
import { collectDrawingDataUrls, exportRegistryOf, serializerFor } from "./registry";
import { serializeHtmlBody } from "./serialize";

const banner = (label: string) =>
  defineAddon({
    id: "banner",
    extensions: [],
    serializers: { banner: { html: () => `<p>${label}</p>` } },
  });

describe("per-editor export registry", () => {
  it("defineAddon stores serializers and does not register them", () => {
    defineAddon({
      id: "quiet",
      extensions: [],
      serializers: { quiet: { html: () => "<p>no</p>" } },
    });
    expect(serializerFor("quiet")).toBeUndefined();
    expect(serializerFor("banner")).toBeUndefined();
  });

  it("two editors export the same node name as different HTML", () => {
    const left = createBlockcnEditor({ preset: "core", addons: [banner("left")] });
    const right = createBlockcnEditor({ preset: "core", addons: [banner("right")] });
    const a = new Editor({ extensions: left.extensions });
    const b = new Editor({ extensions: right.extensions });
    const doc = { type: "doc", content: [{ type: "banner" }] };
    try {
      expect(serializeHtmlBody(doc, [], undefined, exportRegistryOf(a)?.serializers)).toBe("<p>left</p>");
      expect(serializeHtmlBody(doc, [], undefined, exportRegistryOf(b)?.serializers)).toBe("<p>right</p>");
      expect(serializerFor("banner")).toBeUndefined();
    } finally {
      a.destroy();
      b.destroy();
    }
  });

  it("an editor without Excalidraw exports no drawings while another editor has the collector", async () => {
    const plain = createBlockcnEditor({ preset: "core" });
    const drawing = createBlockcnEditor({ preset: "core", addons: [excalidraw()] });
    const a = new Editor({ extensions: plain.extensions });
    const b = new Editor({ extensions: drawing.extensions });
    const doc = {
      type: "doc",
      content: [{ type: "excalidrawBlock", attrs: { scene: "{\"elements\":[]}" } }],
    };
    try {
      expect(await collectDrawingDataUrls(doc, exportRegistryOf(a)?.collectDrawings)).toEqual([]);
      expect(await collectDrawingDataUrls(doc, exportRegistryOf(b)?.collectDrawings)).toEqual([""]);
      expect(await collectDrawingDataUrls(doc)).toEqual([]);
    } finally {
      a.destroy();
      b.destroy();
    }
  });
});
