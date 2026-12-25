import { describe, expect, it } from "vitest";
import { guidePrompt, installerPrompt } from "../../docs/lib/agent-prompts";
import { editorBody, features } from "../../docs/lib/editor-setup";
import meta from "../../docs/content/docs/meta.json";

const docs = "https://docs.blockcn.dev/docs";

describe("agent prompts", () => {
  const guides = meta.pages.filter(slug => slug !== "index" && !slug.startsWith("---"));
  it.each(guides)("links to the relevant guide for %s", slug => {
    const url = `${docs}/${slug}.md`;
    const prompt = guidePrompt(slug, slug, "Example task", url);
    expect(prompt).toContain(url);
    expect(prompt).toContain("Preserve local edits");
    if (slug.startsWith("recipes/")) expect(prompt).toContain("Example task");
    else expect(prompt).not.toContain("recipe to my project");
  });

  it("disables Yjs garbage collection only for shared version history", () => {
    expect(editorBody(["collaboration", "versions"])).toContain("gc: false");
    expect(editorBody(["collaboration"])).not.toContain("gc: false");
    expect(editorBody(["versions"])).not.toContain("useCollaboration");
  });

  it("keeps reference reviews read-only", () => {
    expect(guidePrompt("api-reference", "API", "", docs)).toContain("Do not modify files");
  });

  it("uses the displayed configuration and limits backend instructions to selected features", () => {
    const setup = {
      framework: "Vite", manager: "npm", provider: "React Aria", selected: features,
      command: "npx shadcn@latest add @blockcn-aria/editor @blockcn-aria/all", route: "src/App.tsx",
      page: "<BlockEditor />", docs, body: editorBody(features.map(f => f.id)),
      registryJson: JSON.stringify({ registries: { "@blockcn-aria": "https://blockcn.dev/r/aria/{name}.json" } }),
    };
    const prompt = installerPrompt(setup);
    for (const value of [setup.command, setup.body, setup.registryJson, setup.route, setup.page, "uploadFile", "authenticated rooms", "/api/ai", "/versions.md", "/comments.md", "/suggestions.md"]) {
      expect(prompt).toContain(value);
    }
    const direct = installerPrompt({
      ...setup, selected: [], command: "npx shadcn@latest add https://blockcn.dev/r/aria/editor.json",
      registryJson: undefined, body: undefined,
    });
    expect(direct).toContain("core editor only");
    expect(direct).not.toMatch(/@blockcn-aria|uploadFile|authenticated rooms|\/api\/ai|versions\.md|comments\.md|suggestions\.md/);
  });
});
