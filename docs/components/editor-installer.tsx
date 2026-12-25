"use client";

import { PromptButton } from "./prompt-button";
import { installerPrompt } from "@/lib/agent-prompts";
import { Check, ChevronDown, Copy, FileCode, Puzzle } from "../../editor/src/components/editor/icons";
import { useEffect, useState, type ReactNode } from "react";
import { editorBody, features, installItems, providers, providerRegistry, registryConfig, type Provider } from "@/lib/editor-setup";

const allAddonIds = features.map(feature => feature.id);
const addonCheckbox = "size-4 shrink-0 cursor-pointer appearance-none rounded-[5px] border border-fd-foreground/25 bg-fd-background checked:border-fd-primary checked:bg-fd-primary checked:before:block checked:before:ms-[5px] checked:before:mt-[1px] checked:before:h-[10px] checked:before:w-1 checked:before:rotate-45 checked:before:border-e-2 checked:before:border-b-2 checked:before:border-white forced-colors:appearance-auto indeterminate:border-fd-primary indeterminate:bg-fd-primary indeterminate:before:block indeterminate:before:mx-auto indeterminate:before:h-0.5 indeterminate:before:w-2 indeterminate:before:bg-white";

const runners = { pnpm: "pnpm dlx", npm: "npx", yarn: "yarn dlx", bun: "bunx" };
const pages = {
  "Next.js": "src/app/page.tsx",
  Vite: "src/App.tsx",
  "React Router": "src/routes/home.tsx",
};

function Source({ code }: { code: string }) {
  const tokens = code.split(/("[^"\n]*"|\b(?:import|from|export|default|function|return|const|if|true|false|null)\b|\b[A-Z]\w*\b)/g);
  return tokens.map((token, i) => {
    if (i % 2 === 0) return token;
    const color = token.startsWith('"') ? "text-emerald-700 dark:text-emerald-300"
      : /^[A-Z]/.test(token) ? "text-blue-700 dark:text-blue-300"
      : "text-violet-700 dark:text-violet-300";
    return <span key={i} className={color}>{token}</span>;
  });
}

function CopyButton({ code, label = "Copy" }: { code: string; label?: string }) {
  const [copied, setCopied] = useState("");
  const status = copied === code ? "Copied" : copied === "failed" ? "Select text" : label;
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
    } catch {
      setCopied("failed");
    }
    setTimeout(() => setCopied(""), 2000);
  }
  return (
    <button type="button" onClick={copy} aria-live="polite"
      className="flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium hover:bg-fd-muted">
      {status === "Copied" ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
      {status}
    </button>
  );
}

function Snippet({ title, code, children }: { title?: string; code: string; children?: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-fd-border bg-fd-muted/50">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-fd-border px-3 text-xs">
        {title ? (
          <span className="flex min-w-0 items-center gap-2 font-mono text-fd-muted-foreground">
            <FileCode size={16} className="shrink-0 text-fd-primary" />
            <span className="break-all">{title}</span>
          </span>
        ) : children}
        <CopyButton code={code} />
      </div>
      <pre tabIndex={0} className="max-h-96 overflow-auto p-4 font-mono text-xs leading-[1.7]">
        <code>{title ? <Source code={code} /> : (
          <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">
            <span aria-hidden className="select-none text-fd-primary">$ </span>{code}
          </span>
        )}</code>
      </pre>
    </div>
  );
}

function docsTheme(): "light" | "dark" {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function Preview({ addons = "" }: { addons?: string }) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const playground = process.env.NEXT_PUBLIC_PLAYGROUND_URL || "https://playground.blockcn.dev";
  const url = `/editor-preview/preview.html?addons=${encodeURIComponent(addons)}&theme=${theme}&embed=1`;

  useEffect(() => {
    const sync = () => setTheme(docsTheme());
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  return (
    <div className="not-prose my-4 text-sm">
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" aria-expanded={open} onClick={() => { if (!open) setTheme(docsTheme()); setOpen(!open); }} className="cursor-pointer rounded-lg bg-fd-foreground px-4 py-2 font-medium text-fd-background">
          {open ? "Close preview" : "Try the editor"}
        </button>
        <a className="underline underline-offset-4" target="_blank" rel="noopener noreferrer" href={`${playground}/?addons=${encodeURIComponent(addons)}`}>Open playground ↗</a>
      </div>
      {open && <iframe loading="lazy" title="Blockcn playground" className="mt-4 h-[32rem] w-full rounded-xl border" src={url} />}
    </div>
  );
}

export function EditorInstaller({ registry, docs }: { registry: string; docs: string }) {
  const [framework, setFramework] = useState<keyof typeof pages>("Next.js");
  const [manager, setManager] = useState<keyof typeof runners>("pnpm");
  const [provider, setProvider] = useState<Provider>("base");
  const [direct, setDirect] = useState(false);
  const { namespace, url } = providerRegistry(registry, provider);
  const registryJson = registryConfig(registry, provider);
  const [expanded, setExpanded] = useState(false);
  const [ids, setIds] = useState<string[]>(allAddonIds);
  const allSelected = ids.length === allAddonIds.length;
  const selected = features.filter(f => ids.includes(f.id));
  const items = installItems(selected).map(item =>
    direct ? url.replace("{name}", item) : `${namespace}/${item}`
  );
  const install = `${runners[manager]} shadcn@latest add ${items.join(" ")}`;
  const page = `import { BlockEditor } from "@/components/block-editor";

export default function ${framework === "Vite" ? "App" : "Page"}() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <BlockEditor />
    </main>
  );
}`;
  const body = ids.length ? editorBody(ids) : undefined;
  const prompt = installerPrompt({
    framework, manager, provider: providers[provider], selected, command: install,
    registryJson: direct ? undefined : registryJson, route: pages[framework], page, body, docs,
  });
  const selectStyle = "mt-1.5 h-10 w-full cursor-pointer appearance-none rounded-lg border border-fd-border bg-fd-card ps-3 pe-8 text-sm font-normal shadow-xs focus-visible:outline-fd-primary";
  return (
    <div id="editor-setup" className="not-prose @container my-4 scroll-mt-24 text-sm leading-6 [&_a]:underline [&_a]:underline-offset-4">
      <div className="grid grid-cols-1 gap-5 @min-[38rem]:grid-cols-[minmax(0,1fr)_19rem] @min-[41rem]:grid-cols-[minmax(0,1fr)_22.5rem] @min-[48rem]:grid-cols-[minmax(0,1fr)_25rem] @min-[48rem]:gap-6">
        <aside aria-label="Editor configuration" className="min-w-0 border-b border-fd-border pb-3 @min-[38rem]:border-s @min-[38rem]:border-b-0 @min-[38rem]:ps-4">
          <div className="grid gap-3 @min-[19rem]:grid-cols-2">
            <label className="relative min-w-0 font-semibold">Framework
              <select className={selectStyle} value={framework} onChange={e => setFramework(e.target.value as keyof typeof pages)}>
                {Object.keys(pages).map(x => <option key={x} value={x}>{x === "Vite" ? "React (Vite)" : x}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute end-2 bottom-2" />
            </label>
            <label className="relative min-w-0 font-semibold">UI provider
              <select className={selectStyle} value={provider} onChange={e => setProvider(e.target.value as Provider)}>
                {Object.entries(providers).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute end-2 bottom-2" />
            </label>
          </div>
          <p className="mt-2 text-xs leading-5 text-fd-muted-foreground">
            Match your components.json style. Use Radix for new-york or default.<br />
            Requires Tailwind v4 and <code>@/*</code> mapped to <code>src/*</code>.{" "}
            <a href="/docs/installation#prepare-the-project" className="text-fd-foreground">Set up a project</a>
          </p>
          {framework === "Vite" && <p className="mt-2 text-xs leading-5 text-fd-muted-foreground">Include <code>"node"</code> alongside <code>"vite/client"</code> in compilerOptions.types in tsconfig.app.json.</p>}
          {framework === "React Router" && <p className="mt-2 text-xs leading-5 text-fd-muted-foreground">Use your registered home route file. The example assumes your app directory is src/.</p>}
          <hr className="my-4 border-fd-border" />
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
            className="flex w-full cursor-pointer items-center gap-2 px-1 py-1 font-medium @min-[38rem]:hidden">
            <Puzzle size={16} /> Add-ons
            <span className="ms-auto text-xs text-fd-muted-foreground">{ids.length} selected</span>
            <ChevronDown size={16} className={expanded ? "rotate-180" : ""} />
          </button>
          <fieldset className={expanded ? "min-w-0" : "hidden min-w-0 @min-[38rem]:block"}>
            <legend className="sr-only">Optional features</legend>
            <div className="hidden items-center gap-2 font-semibold @min-[38rem]:flex">
              <Puzzle size={16} /> Add-ons
              <span className="ms-auto text-xs font-normal tabular-nums text-fd-muted-foreground">{ids.length}/{features.length}</span>
            </div>
            <div className="mb-1 flex items-center justify-between gap-4 text-xs">
              <label className="flex cursor-pointer items-center gap-2 py-2 font-medium">
                <input type="checkbox" className={addonCheckbox} checked={allSelected}
                  ref={input => { if (input) input.indeterminate = ids.length > 0 && !allSelected; }}
                  onChange={event => setIds(event.target.checked ? allAddonIds : [])} />
                Select all
              </label>
              <button type="button" disabled={!ids.length} onClick={() => setIds([])}
                className="cursor-pointer py-2 text-fd-muted-foreground transition-colors enabled:hover:text-red-600 dark:enabled:hover:text-red-400 disabled:cursor-default disabled:opacity-50">
                Clear all
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1 @min-[41rem]:grid-cols-3">
              {features.map(({ id, label }) => (
                <label key={id} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md text-xs leading-4 hover:text-fd-primary has-checked:font-medium">
                  <input type="checkbox" className={addonCheckbox} checked={ids.includes(id)}
                    onChange={e => setIds(e.target.checked ? [...ids, id] : ids.filter(x => x !== id))} />
                  {label}
                </label>
              ))}
            </div>
            <p className="mt-3 text-xs leading-5 text-fd-muted-foreground">
              Uncheck any add-ons you don’t need, or clear all to install just the core editor.
              Your command and AI prompt update automatically.
            </p>
          </fieldset>
        </aside>
        <div className="min-w-0 space-y-4 @min-[38rem]:order-first">
          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 id="agent-install" className="scroll-mt-24 font-semibold">Install with a coding agent</h3>
              <PromptButton prompt={prompt} />
            </div>
            <details className="text-xs leading-5">
              <summary className="cursor-pointer text-fd-muted-foreground">Preview AI prompt</summary>
              <pre className="my-3 max-h-80 overflow-auto whitespace-pre-wrap font-mono [overflow-wrap:anywhere]">{prompt}</pre>
              <a href="/docs/agents">Agent guide</a>
            </details>
          </section>
          <div className="flex items-center gap-3 text-xs text-fd-muted-foreground before:h-px before:flex-1 before:bg-fd-border after:h-px after:flex-1 after:bg-fd-border">
            or
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="manual-install" className="scroll-mt-24 font-semibold">Install manually</h3>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-fd-muted-foreground">
              <input type="checkbox" checked={direct} onChange={e => setDirect(e.target.checked)} className="accent-fd-primary" />
              Use direct URLs
            </label>
          </div>
          {!direct && (
            <div className="flex items-start justify-between gap-2">
              <details open className="min-w-0 flex-1 text-xs">
                <summary className="cursor-pointer py-1.5">Merge registries into <code>components.json</code></summary>
                <pre className="mt-2 whitespace-pre-wrap font-mono leading-5 [overflow-wrap:anywhere]"><code>{registryJson}</code></pre>
              </details>
              <CopyButton code={registryJson} label="Copy JSON" />
            </div>
          )}
          <Snippet key={provider + ids.join()} code={install}>
            <div role="group" aria-label="Package manager" className="flex flex-wrap gap-x-3">
              {Object.keys(runners).map(name => (
                <button key={name} type="button" aria-pressed={manager === name}
                  onClick={() => setManager(name as keyof typeof runners)}
                  className="h-11 cursor-pointer border-b-2 border-transparent font-medium text-fd-muted-foreground hover:text-fd-foreground aria-pressed:border-fd-primary aria-pressed:text-fd-foreground">
                  {name}
                </button>
              ))}
            </div>
          </Snippet>
        </div>
        <div className="col-span-full min-w-0 border-t border-fd-border pt-4">
          <details className="py-1">
            <summary className="cursor-pointer font-medium">Configure and render the editor</summary>
            <div className="mt-3 space-y-3">
              {body && <>
                <h3 className="font-semibold">Configure the editor body</h3>
                {ids.includes("ai") && <p>Connect <code>/api/ai</code> to a <a href="/docs/ai#backend-contract">streaming endpoint</a>. Keep provider keys on the server.</p>}
                {ids.includes("collaboration") && <p>Start the <a href="/docs/backend">example server</a> on port 8001. Replace the local URL and example room and configure <a href="/docs/collaboration">authentication</a> before deployment.</p>}
                {ids.includes("media") && <p>Files expire on reload. Add <a href="/docs/blocks#store-uploads">uploadFile</a> for permanent storage.</p>}
                <p>For an existing editor, merge these changes into your current file to keep local edits.</p>
                {ids.some(id => ["comments", "versions", "suggestions"].includes(id)) && <p>Replace the demo user with your signed-in user. Configure storage for <a href="/docs/comments">comments</a> and <a href="/docs/versions">version history</a> before relying on persistence.</p>}
                {ids.some(id => ["mentions", "pages", "linkPreview"].includes(id)) && <p>The example uses sample search results and hostname-only previews. Connect your own data and routing for production.</p>}
                <Snippet key={ids.join()} title="src/components/block-editor-body.tsx" code={body} />
              </>}
              <h3 className="font-semibold">Render the editor</h3>
              <Snippet key={framework} title={pages[framework]} code={page} />
              <p>Run <code>{manager} run dev</code> and type <kbd>/</kbd> on an empty line to insert a block.</p>
            </div>
          </details>
          <Preview addons={selected.filter(f => f.module && !["pages", "linkPreview"].includes(f.id)).map(f => f.id).join(",")} />
          {ids.some(id => ["export", "collaboration", "pages", "linkPreview"].includes(id)) && <p>The playground manages export, shared rooms, page links and link previews separately.</p>}
        </div>
      </div>
    </div>
  );
}
