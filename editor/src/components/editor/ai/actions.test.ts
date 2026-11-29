import { describe, expect, it } from "vitest";
import { ASK_AI_ACTIONS, textForAction } from "./actions";

describe("writing actions", () => {
  it("keeps continue writing, summarizes the document, and diffs a grammar fix", () => {
    const byId = new Map(ASK_AI_ACTIONS.map((action) => [action.id, action]));
    expect(byId.get("continue")?.needsSelection).toBe(false);
    expect(byId.get("summarize-document")).toMatchObject({ usesDocument: true, slash: false });
    expect(byId.get("fix-grammar")?.diff).toBe(true);
    expect(textForAction(byId.get("summarize-document"), "", "The whole note")).toBe("The whole note");
    expect(textForAction(byId.get("fix-grammar"), "Helo", "The whole note")).toBe("Helo");
  });
});