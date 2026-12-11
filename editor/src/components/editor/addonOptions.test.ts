import { Editor } from "@tiptap/core";
import { isValidElement } from "react";
import { Sparkles } from "./icons";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mentionLabel } from "@/components/editor/addons/mentions";
import { defaultFetchMentions } from "@/demo/mentions";
import { ai } from "@/components/editor/ai/aiAddon";
import { columns } from "@/components/editor/addons/columnsAddon";
import { excalidraw } from "@/components/editor/excalidrawAddon";
import { math } from "@/components/editor/addons/mathAddon";
import { mentions } from "@/components/editor/addons/mentionsAddon";
import { table } from "@/components/editor/tableAddon";
import { toc } from "@/components/editor/addons/tocAddon";
import type { AskAITransport } from "@/components/editor/ai/transport";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { tableCellBackgrounds } from "@/components/editor/tableExtensions";
import { createBlockcnEditor } from "@/components/editor/preset";
import { media } from "@/components/editor/mediaAddon";

const paragraph = { type: "doc", content: [{ type: "paragraph" }] };
const editors: Editor[] = [];

function open(extensions: Editor["options"]["extensions"]) {
  const editor = new Editor({ extensions, content: paragraph });
  editors.push(editor);
  return editor;
}

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

describe("add-on options", () => {
  it("mentions requires fetchMentions, and trigger and renderItem are used", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mentions(undefined as never);
    mentions(undefined as never);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith("mentions() requires fetchMentions.");
    warn.mockRestore();

    const fetchMentions = vi.fn(async () => [{ id: "ada", label: "Ada Lovelace" }]);
    const renderItem = (item: { id: string; label: string }) => item.id;
    expect(mentionLabel({ id: "ada", label: "Ada Lovelace" }, renderItem)).toBe("ada");
    const kit = mentions({ fetchMentions, renderItem, trigger: "#" });
    const editor = open([...createEditorExtensions(), ...kit.extensions]);
    const mention = editor.extensionManager.extensions.find((entry) => entry.name === "mention");
    expect(mention?.options.suggestion.char).toBe("#");
    await expect(mention?.options.suggestion.items({ query: "ada" })).resolves.toEqual([
      { id: "ada", label: "Ada Lovelace" },
    ]);
    expect(fetchMentions).toHaveBeenCalledWith("ada");
    const slash = kit.slash?.items.find((item) => item.id === "mention");
    slash?.command(editor, { from: 1, to: 1 });
    expect(editor.getText()).toContain("#");
  });

  it("keeps the demo mention list out of the library", () => {
    expect(defaultFetchMentions("ada").map((item) => item.id)).toEqual(["ada"]);
    expect(defaultFetchMentions("zzz")).toEqual([]);
  });

  it("columns, math, toc, and excalidraw options reach the extension", () => {
    const columnsExt = columns({ min: 3, max: 5, resizable: false }).extensions.find((entry) => entry.name === "columns");
    expect(columnsExt?.options).toMatchObject({ min: 3, max: 5, resizable: false });

    const mathExt = math({ katexOptions: { throwOnError: true } }).extensions[0];
    expect(mathExt?.options.katexOptions).toMatchObject({ throwOnError: true });
    expect(math().extensions[0]?.options.katexOptions).toMatchObject({ throwOnError: false });

    const tocExt = toc({ levels: [1] }).extensions.find((entry) => entry.name === "tocBlock");
    expect(tocExt?.options.levels).toEqual([1]);
    expect(toc().extensions.find((entry) => entry.name === "tocBlock")?.options.levels).toBeUndefined();

    expect(excalidraw({ theme: "dark" }).extensions[0]?.options.theme).toBe("dark");
    expect(excalidraw().extensions[0]?.options.theme).toBe("system");
  });

  it("table resizable and cell backgrounds follow the options", () => {
    const resized = open([...createEditorExtensions(), ...table({ resizable: false }).extensions]);
    expect(resized.extensionManager.extensions.find((entry) => entry.name === "table")?.options.resizable).toBe(false);
    const plain = open([...createEditorExtensions(), ...table({ cellBackgrounds: false }).extensions]);
    expect(tableCellBackgrounds(plain)).toBe(false);
    const painted = open([...createEditorExtensions(), ...table().extensions]);
    expect(tableCellBackgrounds(painted)).toBe(true);
    expect(painted.extensionManager.extensions.find((entry) => entry.name === "table")?.options.resizable).toBe(true);
  });

  it("the React preset keys each add-on's chrome by its id, so {kit.chrome} renders as a list without a warning", () => {
    const kit = createBlockcnEditor({ addons: [table(), media()] });
    const keys = kit.chrome.map((node) => (isValidElement(node) ? node.key : null));
    expect(keys).toEqual(["table", "media"]);
  });

  it("tableCellBackgrounds is false for a destroyed editor instead of throwing", () => {
    // StrictMode renders the table menu once more with the editor it just destroyed, whose schema is null.
    const editor = new Editor({ extensions: [...createEditorExtensions(), ...table().extensions], content: paragraph });
    editor.destroy();
    expect(tableCellBackgrounds(editor)).toBe(false);
  });

  it("ai uses transport instead of endpoint, and passes actions and systemPrompt", () => {
    const transport: AskAITransport = async function* () {
      yield "ok";
    };
    const action = { id: "ship", label: "Ship it", icon: Sparkles, group: "Generate", needsSelection: false };
    const kit = ai({ endpoint: "/api/nope", transport, actions: [action], systemPrompt: "Be brief" });
    expect(kit.slash?.items.map((item) => item.id)).toEqual(["ask-ai", "ask-ai-ship"]);
    expect(isValidElement(kit.chrome)).toBe(true);
    if (!isValidElement(kit.chrome)) return;
    const props = kit.chrome.props as { transport?: unknown; endpoint?: string; systemPrompt?: string };
    expect(props.transport).toBe(transport);
    expect(props.endpoint).toBeUndefined();
    expect(props.systemPrompt).toBe("Be brief");

    const endpointOnly = ai({ endpoint: "/api/ai" });
    if (!isValidElement(endpointOnly.chrome)) throw new Error("missing chrome");
    const endpointProps = endpointOnly.chrome.props as { transport?: unknown; endpoint?: string };
    expect(endpointProps.endpoint).toBe("/api/ai");
    expect(endpointProps.transport).toBeUndefined();
  });
});
