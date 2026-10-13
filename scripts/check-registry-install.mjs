/**
 * `shadcn add` into fresh Vite (radix-nova, base-nova) and Next apps.
 * CI only, not `pnpm test`. Vite's gzip column must stay at or under GZIP_LIMIT_KB.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import http from "node:http";
import net from "node:net";
import { gzipSync } from "node:zlib";
import { pinTiptap } from "./pin-tiptap.mjs";

export const GZIP_LIMIT_KB = 392;
const PRODUCTION_REGISTRY = "https://blockycn.vercel.app/r/";
const ITEMS = [
  "editor-shell",
  "media-blocks",
  "table-toolbar",
  "excalidraw-block",
  "export-menu",
  "ai-menu",
  "collaboration",
  "math",
  "columns",
  "mentions",
  "toc",
];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const editor = path.join(root, "editor");
const shadcn = path.join(editor, "node_modules/.bin/shadcn");

export function rewriteRegistryText(text, origin) {
  const base = origin.endsWith("/") ? origin : `${origin}/`;
  return text.replaceAll(PRODUCTION_REGISTRY, base);
}

/** Vite's own gzip column, so the number matches the demo's main-chunk check. */
export function viteGzipKb(output) {
  const match = /index-[A-Za-z0-9_-]+\.js\s+[\d,.]+\s+kB\s+│\s+gzip:\s+([\d.]+)\s+kB/.exec(output);
  return match ? Number(match[1]) : null;
}

/** Gzip size of the Vite entry chunk, in KiB. `assetsDir` is `dist/assets`. */
export function mainChunkGzipKb(assetsDir) {
  const files = readdirSync(assetsDir).filter((name) => /^index-[\w-]+\.js$/.test(name));
  if (files.length !== 1) {
    throw new Error(`expected one index-*.js in ${assetsDir}, found ${files.join(", ") || "none"}`);
  }
  const gzipBytes = gzipSync(readFileSync(path.join(assetsDir, files[0]))).length;
  return gzipBytes / 1024;
}

function run(cmd, args, cwd) {
  console.log(`\n> ${cmd} ${args.join(" ")}`);
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: "inherit", env: process.env });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} exited ${code ?? signal}`));
    });
  });
}

function capture(cmd, args, cwd) {
  console.log(`\n> ${cmd} ${args.join(" ")}`);
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, env: { ...process.env, NODE_ENV: "production" } });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
      process.stdout.write(chunk);
    });
    child.stderr.on("data", (chunk) => {
      output += chunk;
      process.stderr.write(chunk);
    });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) resolve(output);
      else reject(new Error(`${cmd} exited ${code ?? signal}`));
    });
  });
}

function pm(project, args) {
  if (existsSync(path.join(project, "pnpm-lock.yaml"))) return ["pnpm", ["exec", ...args]];
  return ["npx", ["--no-install", ...args]];
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => resolve(port));
    });
    server.on("error", reject);
  });
}

function serveRegistry(dir) {
  const rootDir = path.resolve(dir);
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, "");
    const file = path.resolve(rootDir, rel);
    if (file !== rootDir && !file.startsWith(`${rootDir}${path.sep}`)) {
      res.writeHead(403);
      res.end();
      return;
    }
    if (!existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end(rel);
      return;
    }
    res.setHeader("content-type", "application/json");
    res.setHeader("access-control-allow-origin", "*");
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      resolve({ server, origin: `http://127.0.0.1:${port}` });
    });
  });
}

async function prepareRegistry(dest) {
  await run(shadcn, ["build"], editor);
  const built = path.join(editor, "public/r");
  rmSync(dest, { recursive: true, force: true });
  cpSync(built, dest, { recursive: true });
  const jsonFiles = readdirSync(dest).filter((name) => name.endsWith(".json"));
  if (jsonFiles.length === 0) throw new Error(`shadcn build wrote no JSON in ${built}`);
  return jsonFiles;
}

function rewriteRegistry(dest, origin) {
  for (const name of readdirSync(dest)) {
    if (!name.endsWith(".json")) continue;
    const file = path.join(dest, name);
    writeFileSync(file, rewriteRegistryText(readFileSync(file, "utf8"), `${origin}/`));
  }
}

async function initProject(parent, name, template, base) {
  await run(shadcn, ["init", "-t", template, "-b", base, "-p", "nova", "-y", "-n", name, "-c", parent], editor);
  const project = path.join(parent, name);
  if (!existsSync(project)) throw new Error(`shadcn init did not create ${project}`);
  writeFileSync(path.join(project, ".npmrc"), "legacy-peer-deps=true\n");
  return project;
}

async function addItems(project, origin, names) {
  for (const name of names) {
    await run(shadcn, ["add", `${origin}/${name}.json`, "-y", "-o", "-c", project], editor);
  }
}

const MATH_APP = `"use client";

import { Editor } from "@/components/editor/Editor";
import { useEditor, DEFAULT_EDITOR_CONTENT } from "@/components/editor/useEditor";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { mathExtensions, MATH_SLASH_CATEGORY } from "@/components/editor/addons/math";

const extensions = [
  ...createEditorExtensions({ slashCategories: [MATH_SLASH_CATEGORY] }),
  ...mathExtensions,
];

export function BlockEditor() {
  const editor = useEditor({ extensions, content: DEFAULT_EDITOR_CONTENT });
  return (
    <Editor editor={editor}>
      <Editor.Frame>
        <Editor.Content />
        <Editor.Chrome />
      </Editor.Frame>
    </Editor>
  );
}
`;

const FULL_APP = `"use client";

import { useEffect } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Editor } from "@/components/editor/Editor";
import { useEditor, DEFAULT_EDITOR_CONTENT } from "@/components/editor/useEditor";
import { useAutosave } from "@/components/editor/useAutosave";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { mediaExtensions } from "@/components/editor/mediaExtensions";
import { MEDIA_SLASH_CATEGORY } from "@/components/editor/mediaSlashItems";
import { MediaToolbars } from "@/components/editor/MediaToolbars";
import { tableExtensions } from "@/components/editor/tableExtensions";
import { TABLE_SLASH_CATEGORY } from "@/components/editor/tableSlashItems";
import { TableToolbar } from "@/components/editor/TableToolbar";
import { excalidrawExtensions } from "@/components/editor/excalidrawExtensions";
import { EXCALIDRAW_SLASH_CATEGORY } from "@/components/editor/excalidrawSlashItems";
import { mathExtensions, MATH_SLASH_CATEGORY } from "@/components/editor/addons/math";
import { createColumnsExtensions, COLUMNS_SLASH_CATEGORY } from "@/components/editor/addons/columns";
import { createMentionExtensions, mentionSlashCategory } from "@/components/editor/addons/mentions";
import { createTocExtensions, TOC_SLASH_CATEGORY } from "@/components/editor/addons/toc";
import { ExportMenu } from "@/components/editor/ExportMenu";
import { AskAI as AskAIExtension } from "@/editor-core/ai/AskAIExtension";
import { AskAI } from "@/components/editor/ai/AskAI";
import { aiSlashItems } from "@/components/editor/ai/aiSlashItems";

const extensions = [
  ...createEditorExtensions({
    slashCategories: [
      MEDIA_SLASH_CATEGORY,
      TABLE_SLASH_CATEGORY,
      EXCALIDRAW_SLASH_CATEGORY,
      MATH_SLASH_CATEGORY,
      COLUMNS_SLASH_CATEGORY,
      mentionSlashCategory(),
      TOC_SLASH_CATEGORY,
      aiSlashItems(),
    ],
  }),
  ...mediaExtensions,
  ...tableExtensions,
  ...excalidrawExtensions,
  ...mathExtensions,
  ...createColumnsExtensions(),
  ...createMentionExtensions({ fetchMentions: async () => [{ id: "ada", label: "Ada" }] }),
  ...createTocExtensions(),
  AskAIExtension,
];

export function BlockEditor() {
  const editor = useEditor({ extensions, content: DEFAULT_EDITOR_CONTENT });
  const autosave = useAutosave(editor, async () => {});
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("collab")) return;
    void import("@/components/editor/collaboration/useCollaboration").then((mod) => {
      void mod.useCollaboration;
    });
  }, []);
  return (
    <TooltipProvider>
      <p>{autosave.status}</p>
      <Editor editor={editor} dir="ltr" messages={{ toolbar: { bold: "Fett" } }}>
        <Editor.Frame>
          <Editor.Content />
          <Editor.Chrome>
            <Editor.SideMenu />
            <Editor.FormattingToolbar />
            <MediaToolbars />
            <TableToolbar />
            <ExportMenu />
            <AskAI />
          </Editor.Chrome>
        </Editor.Frame>
        <Editor.Outline />
      </Editor>
    </TooltipProvider>
  );
}
`;

function writeViteApp(project, source) {
  writeFileSync(path.join(project, "src/App.tsx"), `${source}\nexport default function App() {\n  return <BlockEditor />;\n}\n`);
}

function writeNextApp(project, source) {
  const appDir = existsSync(path.join(project, "src/app"))
    ? path.join(project, "src/app")
    : path.join(project, "app");
  if (!existsSync(path.join(appDir, "page.tsx"))) {
    throw new Error(`no page.tsx under ${project}`);
  }
  const components = existsSync(path.join(project, "src"))
    ? path.join(project, "src/components")
    : path.join(project, "components");
  mkdirSync(components, { recursive: true });
  writeFileSync(path.join(components, "block-editor.tsx"), `${source}\n`);
  const importPath = components.includes(`${path.sep}src${path.sep}`)
    ? "@/components/block-editor"
    : "../components/block-editor";
  writeFileSync(
    path.join(appDir, "page.tsx"),
    `"use client";

import dynamic from "next/dynamic";

const BlockEditor = dynamic(() => import("${importPath}").then((m) => m.BlockEditor), { ssr: false });

export default function Page() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <BlockEditor />
    </main>
  );
}
`,
  );
}

function ensureNodeTypes(project) {
  for (const name of ["tsconfig.app.json", "tsconfig.json"]) {
    const file = path.join(project, name);
    if (!existsSync(file)) continue;
    const text = readFileSync(file, "utf8");
    if (!/"types"\s*:\s*\[/.test(text) || text.includes('"node"')) continue;
    writeFileSync(file, text.replace(/"types"\s*:\s*\[/, '"types": ["node", '));
  }
}

async function typecheck(project) {
  ensureNodeTypes(project);
  const [cmd, args] = pm(project, ["tsc", "-b"]);
  await run(cmd, args, project);
}

async function render(url) {
  const require = createRequire(path.join(editor, "package.json"));
  const { chromium } = require("@playwright/test");
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  try {
    await page.goto(url, { waitUntil: "load", timeout: 30_000 });
    await page.getByRole("heading", { name: "Node gallery" }).click({ clickCount: 3, timeout: 20_000 });
    await page.getByRole("button", { name: "Fett" }).waitFor({ timeout: 15_000 });
    await page.getByText("idle", { exact: true }).waitFor({ timeout: 5_000 });
  } finally {
    await browser.close();
  }
  const real = errors.filter((error) => !/favicon/i.test(error));
  if (real.length > 0) {
    throw new Error(`console errors at ${url}:\n${real.join("\n")}`);
  }
}

async function preview(project, command, args) {
  const port = await freePort();
  const child = spawn(command, [...args, "--port", String(port)], {
    cwd: project,
    stdio: "inherit",
    env: process.env,
  });
  const url = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (child.exitCode != null) throw new Error(`${command} exited ${child.exitCode}`);
    try {
      const response = await fetch(url);
      if (response.ok) return { url, stop: () => child.kill("SIGTERM") };
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  child.kill("SIGTERM");
  throw new Error(`timed out waiting for ${url}`);
}

async function checkVite(project, label, sizes) {
  await pinTiptap(project);
  await typecheck(project);
  const [buildCmd, buildArgs] = pm(project, ["vite", "build"]);
  const output = await capture(buildCmd, buildArgs, project);
  const kb = viteGzipKb(output) ?? mainChunkGzipKb(path.join(project, "dist/assets"));
  sizes[label] = kb;
  console.log(`${label} main chunk ${kb.toFixed(2)} KB gzip (limit ${GZIP_LIMIT_KB})`);
  if (kb > GZIP_LIMIT_KB) {
    throw new Error(`${label} main chunk is ${kb.toFixed(2)} KB gzip, above ${GZIP_LIMIT_KB}`);
  }
  const [previewCmd, previewArgs] = pm(project, ["vite", "preview", "--host", "127.0.0.1", "--strictPort"]);
  const server = await preview(project, previewCmd, previewArgs);
  try {
    await render(server.url);
  } finally {
    server.stop();
  }
}

async function checkNext(project, sizes) {
  await pinTiptap(project);
  await typecheck(project);
  const [buildCmd, buildArgs] = pm(project, ["next", "build"]);
  const output = await capture(buildCmd, buildArgs, project);
  const rows = output
    .split("\n")
    .map((row) => row.trim())
    .filter((row) => row.includes("First Load JS") || /[○ƒ]\s+\//.test(row));
  sizes["next-radix"] = rows;
  console.log(`next-radix\n${rows.join("\n")}`);
  const port = await freePort();
  const [cmd, args] = pm(project, ["next", "start", "-H", "127.0.0.1", "-p", String(port)]);
  const child = spawn(cmd, args, { cwd: project, stdio: "inherit", env: process.env });
  const url = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (child.exitCode != null) throw new Error(`next start exited ${child.exitCode}`);
    try {
      const response = await fetch(url);
      if (response.ok) {
        try {
          await render(url);
        } finally {
          child.kill("SIGTERM");
        }
        return;
      }
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  child.kill("SIGTERM");
  throw new Error(`timed out waiting for ${url}`);
}

async function main() {
  if (!existsSync(shadcn)) throw new Error(`missing ${shadcn}; run pnpm install in editor/`);
  const work = mkdtempSync(path.join(tmpdir(), "blockcn-registry-"));
  const registryDir = path.join(work, "r");
  console.log(`work directory ${work}`);
  const { server, origin } = await (async () => {
    await prepareRegistry(registryDir);
    return serveRegistry(registryDir);
  })();
  rewriteRegistry(registryDir, origin);
  console.log(`registry server listening ${origin}`);
  const sizes = {};
  let failed = false;
  try {
    const radix = await initProject(work, "radix-nova", "vite", "radix");
    await addItems(radix, origin, ["editor-shell", "math"]);
    writeViteApp(radix, MATH_APP);
    await typecheck(radix);
    console.log("math-only install typechecked on top of editor-shell");
    await addItems(radix, origin, ITEMS.filter((name) => name !== "editor-shell" && name !== "math"));
    writeViteApp(radix, FULL_APP);
    await checkVite(radix, "vite-radix", sizes);

    const base = await initProject(work, "base-nova", "vite", "base");
    await addItems(base, origin, ITEMS);
    writeViteApp(base, FULL_APP);
    await checkVite(base, "vite-base", sizes);

    const next = await initProject(work, "next-radix", "next", "radix");
    await addItems(next, origin, ITEMS);
    writeNextApp(next, FULL_APP);
    await checkNext(next, sizes);

    console.log(`installed gzip ${JSON.stringify(sizes)}`);
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    server.close();
    if (!failed && process.env.BLOCKCN_INSTALL_KEEP !== "1") {
      rmSync(work, { recursive: true, force: true });
    } else {
      console.log(`left ${work} in place`);
    }
  }
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  main().catch((error) => {
    console.error("INSTALL FAILED");
    console.error(error);
    process.exit(1);
  });
}
