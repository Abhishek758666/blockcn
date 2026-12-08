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
import { installAndCheckTiptap } from "./tiptap-alignment.mjs";
import { ALL_APP, FULL_APP, MATH_APP } from "./install-apps.mjs";

/** Measured 425.05–426.25 KB on 2026-11-29 after the radix-ui caret fix (L22). */
export const GZIP_LIMIT_KB = 432;
/**
 * The Base UI app (public/r/base). Measured 447.64 KB on 2026-12-01: Base UI's primitives for
 * the project's own components (no Radix: the slash menu no longer uses cmdk).
 */
export const BASE_GZIP_LIMIT_KB = 452;
/**
 * The React Aria app (public/r/aria). Measured 447.77 KB on 2026-12-01: react-aria-components
 * for the project's own components, and no other library.
 */
export const ARIA_GZIP_LIMIT_KB = 452;
/** Every add-on statically imported (ALL_APP). Measured 468.64 KB on 2026-11-29. */
export const ALL_ITEMS_GZIP_LIMIT_KB = 480;
const PRODUCTION_REGISTRY = "https://blockcn.dev/r/";
export const ITEMS = [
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
  "comments",
];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const editor = path.join(root, "editor");
/** Every installable item (editor-ui and editor-core arrive as dependencies). */
export const ALL_ITEMS = JSON.parse(readFileSync(path.join(editor, "registry.json"), "utf8"))
  .items.map((item) => item.name)
  .filter((name) => name !== "editor-ui" && name !== "editor-core");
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

export function serveRegistry(dir) {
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

/** Builds every base folder (scripts/build-registry.mjs) and copies public/r to `dest`. */
export async function prepareRegistry(dest) {
  await run("node", [path.join(root, "scripts/build-registry.mjs")], editor);
  const built = path.join(editor, "public/r");
  rmSync(dest, { recursive: true, force: true });
  cpSync(built, dest, { recursive: true });
  const jsonFiles = readdirSync(path.join(dest, "radix")).filter((name) => name.endsWith(".json"));
  if (jsonFiles.length === 0) throw new Error(`the build wrote no JSON in ${built}/radix`);
  for (const base of ["base", "aria"]) {
    if (!existsSync(path.join(dest, base, "editor-ui.json"))) throw new Error(`the build wrote no ${base} items in ${built}/${base}`);
  }
  return jsonFiles;
}

/** Points every blockcn.dev URL in the copied registry (all base folders, pinned copies too) at `origin`. */
export function rewriteRegistry(dest, origin) {
  for (const name of readdirSync(dest)) {
    const file = path.join(dest, name);
    if (statSync(file).isDirectory()) {
      rewriteRegistry(file, origin);
      continue;
    }
    if (!name.endsWith(".json")) continue;
    writeFileSync(file, rewriteRegistryText(readFileSync(file, "utf8"), `${origin}/`));
  }
}

/** The folder blockcn.dev serves to a project of this component library (see landing/next.config.ts). */
export function buildFor(base) {
  if (base === "radix" || base === "base" || base === "aria") return base;
  throw new Error(`no registry build for component library "${base}"`);
}

export async function initProject(parent, name, template, base) {
  await run(shadcn, ["init", "-t", template, "-b", base, "-p", "nova", "-y", "-n", name, "-c", parent], editor);
  const project = path.join(parent, name);
  if (!existsSync(project)) throw new Error(`shadcn init did not create ${project}`);
  // No .npmrc: the install must work with npm defaults, as the installation docs promise.
  return project;
}

export async function addItems(project, origin, names, base = "radix") {
  for (const name of names) {
    // Each add also fetches shadcn's own items from ui.shadcn.com, which now and then times out.
    for (let attempt = 1; ; attempt++) {
      try {
        await run(shadcn, ["add", `${origin}/${buildFor(base)}/${name}.json`, "-y", "-o", "-c", project], editor);
        break;
      } catch (error) {
        if (attempt >= 3) throw error;
        console.log(`shadcn add ${name} failed (attempt ${attempt}); retrying`);
      }
    }
  }
}

/**
 * shadcn's base-nova scroll-area.tsx (as of 2026-12-01) imports React without using it, so a
 * fresh Vite app with noUnusedLocals fails `tsc -b` (TS6133) as soon as scroll-area is added.
 * That is upstream, not blockcn; drop the import so the check tests our files. A no-op once fixed.
 */
export function patchUpstreamScrollArea(project) {
  const file = path.join(project, "src/components/ui/scroll-area.tsx");
  if (!existsSync(file)) return;
  const text = readFileSync(file, "utf8");
  if (/\bReact\./.test(text)) return;
  writeFileSync(file, text.replace(/^import \* as React from "react"\n/m, ""));
}

export function writeViteApp(project, source) {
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

/**
 * `npm run lint` in a fresh Next app must pass with every item installed: create-next-app's
 * eslint-config-next includes the React Compiler rules (react-hooks/refs, set-state-in-effect, …).
 * Warnings are allowed, as `next lint` / `eslint .` allow them. Skipped if the app has no ESLint config.
 */
export async function lintNext(project) {
  const configs = ["eslint.config.mjs", "eslint.config.js", "eslint.config.ts", ".eslintrc.json"];
  if (!configs.some((name) => existsSync(path.join(project, name)))) {
    console.log(`${path.basename(project)}: no ESLint config, lint skipped`);
    return;
  }
  const [cmd, args] = pm(project, ["eslint", "."]);
  await run(cmd, args, project);
  console.log(`${path.basename(project)}: eslint . passed`);
}

export async function typecheck(project) {
  ensureNodeTypes(project);
  const [cmd, args] = pm(project, ["tsc", "-b"]);
  await run(cmd, args, project);
}

export async function render(url) {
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
    // The first heading of DEFAULT_EDITOR_CONTENT, whatever its text.
    await page.locator(".ProseMirror h1").first().click({ clickCount: 3, timeout: 20_000 });
    await page.getByRole("button", { name: "Fett" }).waitFor({ timeout: 15_000 });
    // Autosave is mounted and settled: "idle", or "saved" when an add-on updates the
    // document on load (pages refreshes stored page titles from fetchPages).
    await page.getByText(/^(idle|saved)$/).waitFor({ timeout: 5_000 });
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

export async function checkVite(project, label, sizes, limitKb = GZIP_LIMIT_KB) {
  await installAndCheckTiptap(project);
  await typecheck(project);
  const [buildCmd, buildArgs] = pm(project, ["vite", "build"]);
  const output = await capture(buildCmd, buildArgs, project);
  const kb = viteGzipKb(output) ?? mainChunkGzipKb(path.join(project, "dist/assets"));
  sizes[label] = kb;
  console.log(`${label} main chunk ${kb.toFixed(2)} KB gzip (limit ${limitKb})`);
  if (kb > limitKb) {
    throw new Error(`${label} main chunk is ${kb.toFixed(2)} KB gzip, above ${limitKb}`);
  }
  const [previewCmd, previewArgs] = pm(project, ["vite", "preview", "--host", "127.0.0.1", "--strictPort"]);
  const server = await preview(project, previewCmd, previewArgs);
  try {
    await render(server.url);
  } finally {
    server.stop();
  }
}

export async function checkNext(project, sizes, label = "next-radix") {
  await installAndCheckTiptap(project);
  await typecheck(project);
  await lintNext(project);
  const [buildCmd, buildArgs] = pm(project, ["next", "build"]);
  const output = await capture(buildCmd, buildArgs, project);
  const rows = output
    .split("\n")
    .map((row) => row.trim())
    .filter((row) => row.includes("First Load JS") || /[○ƒ]\s+\//.test(row));
  sizes[label] = rows;
  console.log(`${label}\n${rows.join("\n")}`);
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
    // Build the minimal install too: a package that only another item brings in
    // (yjs for the drag handle, before 2026-11-29) fails here and nowhere else.
    await capture(...pm(radix, ["vite", "build"]), radix);
    console.log("editor-shell + math typechecked and built on their own");
    await addItems(radix, origin, ITEMS.filter((name) => name !== "editor-shell" && name !== "math"));
    writeViteApp(radix, FULL_APP);
    await checkVite(radix, "vite-radix", sizes);

    const base = await initProject(work, "base-nova", "vite", "base");
    await addItems(base, origin, ITEMS, "base");
    patchUpstreamScrollArea(base);
    writeViteApp(base, FULL_APP);
    await checkVite(base, "vite-base", sizes, BASE_GZIP_LIMIT_KB);

    const aria = await initProject(work, "aria-nova", "vite", "aria");
    await addItems(aria, origin, ITEMS, "aria");
    writeViteApp(aria, FULL_APP);
    await checkVite(aria, "vite-aria", sizes, ARIA_GZIP_LIMIT_KB);

    const all = await initProject(work, "all-items", "vite", "radix");
    await addItems(all, origin, ALL_ITEMS);
    writeViteApp(all, ALL_APP);
    await checkVite(all, "vite-all-items", sizes, ALL_ITEMS_GZIP_LIMIT_KB);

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
  const stack = process.env.BLOCKCN_INSTALL_STACK;
  const run = () =>
    stack ? import("./registry-stacks.mjs").then((mod) => mod.runInstallStack(stack)) : main();
  run().catch((error) => {
    console.error("INSTALL FAILED");
    console.error(error);
    process.exit(1);
  });
}
