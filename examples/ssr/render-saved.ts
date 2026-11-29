import type { JSONContent } from "../../editor/src/index.ts";
import { columnsSerializers } from "../../editor/src/components/editor/addons/columnsSerialize.ts";
import { mathSerializers } from "../../editor/src/components/editor/addons/mathSerialize.ts";
import { tocSerializers } from "../../editor/src/components/editor/addons/tocSerialize.ts";
import { excalidrawSerializers } from "../../editor/src/components/editor/excalidraw/exportDrawings.ts";
import { mediaSerializers } from "../../editor/src/components/editor/mediaSerialize.ts";
import { renderDocument } from "../../editor/src/lib/export/serialize.ts";

/** Add-on serializers for a server render. Same maps the editor uses when it exports. */
export const serverAddons = [
  { serializers: mediaSerializers },
  { serializers: excalidrawSerializers },
  { serializers: mathSerializers },
  { serializers: columnsSerializers },
  { serializers: tocSerializers },
] as const;

/** One stored document that uses every add-on block, plus a table (core HTML). */
export const savedDocument: JSONContent = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Notes" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "With " },
        { type: "mention", attrs: { id: "ada", label: "Ada" } },
        { type: "text", text: " and " },
        { type: "inlineMath", attrs: { latex: "E=mc^2" } },
      ],
    },
    { type: "image", attrs: { src: "https://example.com/a.png", alt: "Diagram" } },
    { type: "videoBlock", attrs: { src: "https://example.com/a.mp4" } },
    { type: "audioBlock", attrs: { src: "https://example.com/a.mp3" } },
    { type: "fileBlock", attrs: { src: "https://example.com/a.pdf", name: "Notes" } },
    { type: "linkBlock", attrs: { src: "https://example.com" } },
    { type: "embedFrame", attrs: { src: "https://example.com/embed" } },
    { type: "excalidrawBlock", attrs: {} },
    { type: "blockMath", attrs: { latex: "a^2+b^2" } },
    {
      type: "columns",
      content: [
        {
          type: "column",
          attrs: { width: 50 },
          content: [{ type: "paragraph", content: [{ type: "text", text: "Left" }] }],
        },
        {
          type: "column",
          attrs: { width: 50 },
          content: [{ type: "paragraph", content: [{ type: "text", text: "Right" }] }],
        },
      ],
    },
    { type: "tocBlock" },
    {
      type: "table",
      content: [
        {
          type: "tableRow",
          content: [
            { type: "tableHeader", content: [{ type: "paragraph", content: [{ type: "text", text: "H" }] }] },
            { type: "tableCell", content: [{ type: "paragraph", content: [{ type: "text", text: "C" }] }] },
          ],
        },
      ],
    },
  ],
};

/** HTML for a document loaded from the database. Safe to call from a Server Component or a route handler. */
export function savedDocumentHtml(json: JSONContent = savedDocument): string {
  return renderDocument(json, { addons: serverAddons });
}
