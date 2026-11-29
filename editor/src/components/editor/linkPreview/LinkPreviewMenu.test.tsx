import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, expect, it } from "vitest";
import { EditorContext } from "../../../components/editor/editorContext";
import { createEditorExtensions } from "../../../editor-core/schema/extensions";
import { createEditor } from "../../../test/editor";
import { LinkPreviewMenu } from "./LinkPreviewMenu";
import { createLinkPreviewExtensions } from "./linkPreview";
import { setLinkPrompt } from "./prompt";

afterEach(() => cleanup());

it("moves with the arrow keys and has no serious axe violations", async () => {
  const editor = createEditor("<p></p>", [
    ...createEditorExtensions(),
    ...createLinkPreviewExtensions({ fetchMetadata: async () => ({ title: "Example" }) }),
  ]);
  setLinkPrompt(editor, { url: "https://example.com/hello", from: 1, to: 1 });
  render(
    <EditorContext.Provider value={{ editor }}>
      <div data-editor-frame="">
        <LinkPreviewMenu />
      </div>
    </EditorContext.Provider>,
  );
  const menu = screen.getByRole("menu", { name: "Link preview" });
  fireEvent.keyDown(menu, { key: "ArrowRight" });
  expect(document.activeElement?.textContent).toBe("Mention");
  const results = await axe.run(document.body, {
    rules: { "color-contrast": { enabled: false } },
    resultTypes: ["violations"],
  });
  const serious = results.violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map((violation) => violation.id);
  expect(serious).toEqual([]);
  editor.destroy();
});
