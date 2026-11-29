/**
 * One extra install per CI job. The default script covers Vite + React 19
 * (radix and base) and the Next app router.
 * BLOCKCN_INSTALL_STACK=react18|next-pages|react-router
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import net from "node:net";
import { installAndCheckTiptap } from "./tiptap-alignment.mjs";
import { FULL_APP } from "./install-apps.mjs";
import {
  ITEMS,
  addItems,
  checkNext,
  checkVite,
  initProject,
  prepareRegistry,
  render,
  rewriteRegistry,
  serveRegistry,
  writeViteApp,
} from "./check-registry-install.mjs";

export const INSTALL_STACKS = ["react18", "next-pages", "react-router"];

function npm(project, args) {
  return new Promise((resolve, reject) => {
    const child = spawn("npm", args, { cwd: project, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`npm ${args.join(" ")} exited ${code}`));
    });
  });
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

/** Vite template ships React 19. Pin the 18.3 line before the install's npm install. */
export function pinReact18(project) {
  const pkgPath = path.join(project, "package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  pkg.dependencies.react = "18.3.1";
  pkg.dependencies["react-dom"] = "18.3.1";
  pkg.devDependencies ??= {};
  pkg.devDependencies["@types/react"] = "18.3.28";
  pkg.devDependencies["@types/react-dom"] = "18.3.7";
  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
}

/** Next app-router scaffold → pages router. Keeps the Tailwind file the app imported. */
export function convertToPagesRouter(project) {
  const config = JSON.parse(readFileSync(path.join(project, "components.json"), "utf8"));
  const cssRel = config.tailwind?.css;
  if (!cssRel) throw new Error("components.json has no tailwind.css");
  const appDir = existsSync(path.join(project, "src/app")) ? path.join(project, "src/app") : path.join(project, "app");
  const root = path.dirname(appDir);
  const cssAbs = path.join(project, cssRel);
  let cssKeep = cssAbs;
  if (cssAbs.startsWith(`${appDir}${path.sep}`)) {
    cssKeep = path.join(root, "globals.css");
    writeFileSync(cssKeep, readFileSync(cssAbs, "utf8"));
  }
  const pagesDir = path.join(root, "pages");
  rmSync(appDir, { recursive: true, force: true });
  mkdirSync(pagesDir, { recursive: true });
  const cssImport = path.relative(pagesDir, cssKeep).replaceAll(path.sep, "/");
  writeFileSync(
    path.join(pagesDir, "_app.tsx"),
    `import type { AppProps } from "next/app";\nimport "${cssImport.startsWith(".") ? cssImport : `./${cssImport}`}";\n\nexport default function App({ Component, pageProps }: AppProps) {\n  return <Component {...pageProps} />;\n}\n`,
  );
  const components = path.join(root, "components");
  mkdirSync(components, { recursive: true });
  writeFileSync(path.join(components, "block-editor.tsx"), `${FULL_APP}\n`);
  const importPath = root.endsWith(`${path.sep}src`) ? "@/components/block-editor" : "../components/block-editor";
  writeFileSync(
    path.join(pagesDir, "index.tsx"),
    `import dynamic from "next/dynamic";\n\nconst BlockEditor = dynamic(() => import("${importPath}").then((m) => m.BlockEditor), { ssr: false });\n\nexport default function Page() {\n  return (\n    <main className="mx-auto max-w-3xl px-4 py-10">\n      <BlockEditor />\n    </main>\n  );\n}\n`,
  );
  hoistGlobalCss(project, pagesDir);
}

/**
 * The pages router allows a global stylesheet only from `pages/_app`.
 * Vite and the app router allow the same import beside the component.
 */
export function hoistGlobalCss(project, pagesDir) {
  const specs = new Set();
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === "node_modules" || name === ".next" || name === "pages") continue;
      const file = path.join(dir, name);
      if (statSync(file).isDirectory()) walk(file);
      else if (/\.(ts|tsx)$/.test(name)) files.push(file);
    }
  };
  walk(project);
  for (const file of files) {
    let text = readFileSync(file, "utf8");
    const next = text.replace(/import\s+["']([^"']+\.css)["'];?\n/g, (_full, spec) => {
      specs.add(spec.startsWith(".") ? path.relative(pagesDir, path.resolve(path.dirname(file), spec)) : spec);
      return "";
    });
    const withoutKatex = next.replace(/import\(["']katex\/dist\/katex\.min\.css["']\)/g, () => {
      specs.add("katex/dist/katex.min.css");
      return "Promise.resolve()";
    });
    if (withoutKatex !== text) writeFileSync(file, withoutKatex);
  }
  if (specs.size === 0) return;
  const appFile = path.join(pagesDir, "_app.tsx");
  const imports = [...specs]
    .map((spec) => {
      const normalized = spec.split(path.sep).join("/");
      if (normalized.startsWith(".")) return normalized;
      if (!normalized.includes("/")) return `./${normalized}`;
      return normalized;
    })
    .map((spec) => `import "${spec}";`)
    .join("\n");
  writeFileSync(appFile, `${imports}\n${readFileSync(appFile, "utf8")}`);
}

/**
 * `shadcn add` rewrites `@/` to this template's `~/` alias and drops the `src/`
 * prefix, so the editor lands next to `app/`. The sample app follows that.
 */
export function routerBlockEditorSource(source) {
  return source.replaceAll("@/components/", "./").replaceAll("@/editor-core/", "../editor-core/");
}

function writeRouterHome(project) {
  const home = path.join(project, "app/routes/home.tsx");
  if (!existsSync(home)) throw new Error(`no ${home}`);
  mkdirSync(path.join(project, "components"), { recursive: true });
  writeFileSync(path.join(project, "components/block-editor.tsx"), `${routerBlockEditorSource(FULL_APP)}\n`);
  writeFileSync(
    home,
    `import { useEffect, useState, type ComponentType } from "react";\n\nexport default function Home() {\n  const [Editor, setEditor] = useState<ComponentType | null>(null);\n  useEffect(() => {\n    void import("../../components/block-editor").then((mod) => setEditor(() => mod.BlockEditor));\n  }, []);\n  return Editor ? <Editor /> : null;\n}\n`,
  );
}

async function checkRouter(project, sizes) {
  await installAndCheckTiptap(project);
  await npm(project, ["run", "typecheck"]);
  await npm(project, ["run", "build"]);
  const port = await freePort();
  const child = spawn("npx", ["--no-install", "react-router-serve", "./build/server/index.js"], {
    cwd: project,
    stdio: "inherit",
    env: { ...process.env, PORT: String(port) },
  });
  const url = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (child.exitCode != null) throw new Error(`react-router-serve exited ${child.exitCode}`);
    try {
      const response = await fetch(url);
      if (response.ok) {
        try {
          await render(url);
        } finally {
          child.kill("SIGTERM");
        }
        sizes["react-router"] = "rendered";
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

export async function runInstallStack(name) {
  if (!INSTALL_STACKS.includes(name)) {
    throw new Error(`unknown stack ${name}; expected ${INSTALL_STACKS.join(", ")}`);
  }
  const work = mkdtempSync(path.join(tmpdir(), "blockcn-stack-"));
  const registryDir = path.join(work, "r");
  console.log(`work directory ${work}`);
  await prepareRegistry(registryDir);
  const { server, origin } = await serveRegistry(registryDir);
  rewriteRegistry(registryDir, origin);
  console.log(`registry server listening ${origin}`);
  const sizes = {};
  let failed = false;
  try {
    if (name === "react18") {
      const project = await initProject(work, "vite-react18", "vite", "radix");
      await addItems(project, origin, ITEMS);
      pinReact18(project);
      writeViteApp(project, FULL_APP);
      await checkVite(project, "vite-react18", sizes);
    } else if (name === "next-pages") {
      const project = await initProject(work, "next-pages", "next", "radix");
      await addItems(project, origin, ITEMS);
      convertToPagesRouter(project);
      await checkNext(project, sizes, "next-pages");
    } else {
      const project = await initProject(work, "react-router", "react-router", "radix");
      await addItems(project, origin, ITEMS);
      writeRouterHome(project);
      await checkRouter(project, sizes);
    }
    console.log(`installed stack ${name} ${JSON.stringify(sizes)}`);
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    server.close();
    if (!failed && process.env.BLOCKCN_INSTALL_KEEP !== "1") rmSync(work, { recursive: true, force: true });
    else console.log(`left ${work} in place`);
  }
}
