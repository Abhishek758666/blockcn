import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  INSTALL_STACKS,
  convertToPagesRouter,
  hoistGlobalCss,
  pinReact18,
  routerBlockEditorSource,
} from "../../scripts/registry-stacks.mjs";

describe("registry stacks", () => {
  it("names the stacks CI runs besides the default Vite and Next app-router install", () => {
    expect(INSTALL_STACKS).toEqual(["react18", "next-pages", "react-router"]);
  });

  it("pins React 18.3 on a Vite package.json", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "blockcn-react18-"));
    writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ dependencies: { react: "^19.0.0", "react-dom": "^19.0.0" }, devDependencies: {} }),
    );
    try {
      pinReact18(dir);
      const pkg = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"));
      expect(pkg.dependencies.react).toBe("18.3.1");
      expect(pkg.dependencies["react-dom"]).toBe("18.3.1");
      expect(pkg.devDependencies["@types/react"]).toBe("18.3.28");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("turns a Next app directory into a pages router", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "blockcn-pages-"));
    const app = path.join(dir, "src/app");
    mkdirSync(app, { recursive: true });
    writeFileSync(path.join(app, "globals.css"), "@import \"tailwindcss\";\n");
    writeFileSync(path.join(app, "page.tsx"), "export default function Page() { return null }\n");
    writeFileSync(
      path.join(dir, "components.json"),
      JSON.stringify({ tailwind: { css: "src/app/globals.css" } }),
    );
    try {
      convertToPagesRouter(dir);
      expect(readFileSync(path.join(dir, "src/pages/index.tsx"), "utf8")).toContain("ssr: false");
      expect(readFileSync(path.join(dir, "src/pages/_app.tsx"), "utf8")).toContain("../globals.css");
      mkdirSync(path.join(dir, "src/components/editor"), { recursive: true });
      writeFileSync(
        path.join(dir, "src/components/editor/Editor.tsx"),
        'import "./editor.css";\nexport const Editor = () => null;\n',
      );
      writeFileSync(path.join(dir, "src/components/editor/editor.css"), ".editor {}\n");
      hoistGlobalCss(dir, path.join(dir, "src/pages"));
      expect(readFileSync(path.join(dir, "src/components/editor/Editor.tsx"), "utf8")).not.toContain(".css");
      expect(readFileSync(path.join(dir, "src/pages/_app.tsx"), "utf8")).toContain("../components/editor/editor.css");
      expect(readFileSync(path.join(dir, "src/components/block-editor.tsx"), "utf8")).toContain("BlockEditor");
      expect(() => readFileSync(path.join(dir, "src/app/page.tsx"), "utf8")).toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rewrites the sample app onto the React Router layout", () => {
    const source = 'import { Editor } from "@/components/editor/Editor";\nimport { createEditorExtensions } from "@/editor-core/schema/extensions";\n';
    expect(routerBlockEditorSource(source)).toBe(
      'import { Editor } from "./editor/Editor";\nimport { createEditorExtensions } from "../editor-core/schema/extensions";\n',
    );
  });
});
