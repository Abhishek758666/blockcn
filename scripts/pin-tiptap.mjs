/**
 * shadcn writes caret ranges, and npm then floats starter-kit's packages to
 * 3.32 while core stays 3.29.0. Those builds do not match. Pin the set this
 * repo tests, including peers npm will not install on its own.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";

const V29 = "3.29.0";
const NAMES = [
  "core",
  "pm",
  "react",
  "starter-kit",
  "markdown",
  "suggestion",
  "extensions",
  "extension-blockquote",
  "extension-bold",
  "extension-bubble-menu",
  "extension-bullet-list",
  "extension-code",
  "extension-code-block",
  "extension-code-block-lowlight",
  "extension-collaboration",
  "extension-collaboration-caret",
  "extension-document",
  "extension-drag-handle",
  "extension-drag-handle-react",
  "extension-dropcursor",
  "extension-floating-menu",
  "extension-gapcursor",
  "extension-hard-break",
  "extension-heading",
  "extension-horizontal-rule",
  "extension-image",
  "extension-italic",
  "extension-link",
  "extension-list",
  "extension-list-item",
  "extension-list-keymap",
  "extension-mention",
  "extension-node-range",
  "extension-ordered-list",
  "extension-paragraph",
  "extension-placeholder",
  "extension-strike",
  "extension-subscript",
  "extension-superscript",
  "extension-table",
  "extension-task-item",
  "extension-task-list",
  "extension-text",
  "extension-underline",
];

export const TIPTAP_PINS = {
  ...Object.fromEntries(NAMES.map((name) => [`@tiptap/${name}`, V29])),
  "@tiptap/extension-color": "3.29.2",
  "@tiptap/extension-highlight": "3.29.2",
  "@tiptap/extension-text-align": "3.29.2",
  "@tiptap/extension-text-style": "3.29.2",
  "@tiptap/y-tiptap": "3.0.9",
  "y-protocols": "1.0.7",
};

export function pinTiptap(project) {
  const pkgPath = path.join(project, "package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  pkg.dependencies ??= {};
  for (const [name, version] of Object.entries(TIPTAP_PINS)) pkg.dependencies[name] = version;
  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
  return new Promise((resolve, reject) => {
    const child = spawn("npm", ["install", "--no-audit", "--no-fund"], { cwd: project, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`npm install exited ${code}`));
    });
  });
}
