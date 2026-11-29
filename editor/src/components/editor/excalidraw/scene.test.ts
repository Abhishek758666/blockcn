import { describe, expect, it } from "vitest";
import { parseScene } from "./hooks";

describe("parseScene", () => {
  it("keeps an image data URL and drops script and extra app state", () => {
    const scene = parseScene(
      JSON.stringify({
        elements: [{ type: "rectangle", id: "a" }, "nope", null],
        appState: { viewBackgroundColor: "#fff", collaborators: { x: 1 }, name: "injected" },
        files: {
          ok: { mimeType: "image/png", dataURL: "data:image/png;base64,aaaa" },
          svg: { mimeType: "image/svg+xml", dataURL: "data:image/svg+xml,<svg onload='alert(1)'>" },
          script: { mimeType: "text/html", dataURL: "javascript:alert(1)" },
        },
      }),
    );
    expect(scene.elements).toEqual([{ type: "rectangle", id: "a" }]);
    expect(scene.appState).toEqual({ viewBackgroundColor: "#fff" });
    expect(Object.keys(scene.files)).toEqual(["ok"]);
  });

  it("returns an empty scene for invalid JSON", () => {
    expect(parseScene("{")).toEqual({ elements: [], appState: {}, files: {} });
  });
});
