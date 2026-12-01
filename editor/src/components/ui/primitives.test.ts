import { describe, expect, it } from "vitest";
import registry from "../../../registry.json";

describe("the editor uses the project's own components/ui", () => {
  it("no registry item writes to the user's components/ui", () => {
    const writes = registry.items.flatMap((item) =>
      item.files
        .map((file) => ("target" in file && typeof file.target === "string" ? file.target : file.path))
        .filter((target) => /(^|\/)components\/(editor\/)?ui\//.test(target))
        .map((target) => `${item.name} → ${target}`),
    );
    expect(writes).toEqual([]);
  });

  it("editor-ui ships only the per-library kit and the shared list, and pulls in shadcn's own components", () => {
    const editorUi = registry.items.find((item) => item.name === "editor-ui");
    expect(editorUi?.files.map((file) => file.path)).toEqual([
      "src/components/editor/kit.radix.tsx",
      "src/components/editor/EditorList.tsx",
    ]);
    expect(editorUi?.registryDependencies).toEqual(expect.arrayContaining(["utils", "button", "popover", "dropdown-menu", "tooltip"]));
    // Bare names resolve against the project's own style; a URL would pin one style for everyone.
    expect(editorUi?.registryDependencies.filter((dep) => dep.includes("/"))).toEqual([]);
  });
});
