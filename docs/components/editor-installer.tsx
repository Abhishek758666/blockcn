"use client";

import { PromptButton } from "./prompt-button";
import { installerPrompt } from "@/lib/agent-prompts";
import { Check, ChevronDown, Copy, FileCode, Info, Puzzle } from "../../editor/src/components/editor/icons";
import { useEffect, useState, type ReactNode } from "react";
import { editorBody, features, installItems, providers, providerRegistry, type Provider } from "@/lib/editor-setup";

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
      <div className="flex min-h-11 items-center justify-between gap-2 border-b border-fd-border px-3 text-xs">
        {title ? (
          <span className="flex min-w-0 items-center gap-2 font-mono text-fd-muted-foreground">
            <FileCode size={16} className="shrink-0 text-fd-primary" />
            <span className="break-all">{title}</span>
          </span>
        ) : children}
        <CopyButton code={code} />
      </div>
      <pre tabIndex={0} className="max-h-96 overflow-auto p-4 font-mono text-[13px] leading-[1.7]">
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
  const url = `${playground}/?addons=${encodeURIComponent(addons)}&theme=${theme}`;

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
  const registryJson = JSON.stringify({
    registries: { [namespace]: url, "@blockcn": registry + "/{style}/{name}.json" },
  }, null, 2);
  const [expanded, setExpanded] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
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
  const heading = "pt-3 text-lg font-semibold tracking-tight";
  return (
    <div className="not-prose my-4 space-y-4 text-sm leading-6 [&_a]:underline [&_a]:underline-offset-4">
      <p className="text-fd-muted-foreground">
        Requires Tailwind v4 and <code>@/*</code> mapped to <code>src/*</code>.{" "}
        <a href="/docs/installation#prepare-the-project" className="text-fd-foreground">Set up a project</a>
      </p>
      <div className="grid grid-cols-2 gap-3">
        <label className="relative min-w-0 font-medium">Framework
          <select className={selectStyle} value={framework} onChange={e => setFramework(e.target.value as keyof typeof pages)}>
            {Object.keys(pages).map(x => <option key={x}>{x}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute end-2 bottom-2" />
        </label>
        <label className="relative min-w-0 font-medium">UI provider
          <select className={selectStyle} value={provider} onChange={e => setProvider(e.target.value as Provider)}>
            {Object.entries(providers).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute end-2 bottom-2" />
        </label>
      </div>
      <p className="-mt-2 text-xs leading-5 text-fd-muted-foreground">
        Match your components.json style. Use Radix for new-york or default.
      </p>
      {!direct && (
        <aside role="note" aria-label="Registry setup"
          className="flex gap-2.5 rounded-xl border border-fd-primary/25 bg-fd-primary/5 px-3 py-2.5 text-sm leading-5">
          <Info size={18} className="mt-0.5 shrink-0 text-fd-primary" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-x-2">
              <p>Merge these registries into <code>components.json</code>.</p>
              <CopyButton code={registryJson} label="Copy JSON" />
            </div>
            <pre className="mt-1 overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-5 [overflow-wrap:anywhere]"><code>{registryJson}</code></pre>
          </div>
        </aside>
      )}
      <div className="rounded-xl border border-fd-border">
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
          className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-3 text-start hover:bg-fd-muted/60">
          <Puzzle size={18} className="shrink-0 text-fd-primary" />
          <span className="font-medium">Add-ons</span>
          <span className="ms-auto truncate text-xs text-fd-muted-foreground">
            {selected.length ? selected.map(f => f.label).join(", ") : "Optional"}
          </span>
          <ChevronDown className={expanded ? "shrink-0 rotate-180" : "shrink-0"} />
        </button>
        {expanded && (
          <fieldset className="border-t border-fd-border p-3">
            <legend className="sr-only">Optional features</legend>
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
              {features.map(({ id, label }) => (
                <label key={id} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-2 text-[13px] hover:bg-fd-muted has-checked:bg-fd-primary/10">
                  <input type="checkbox" className="size-4 shrink-0 accent-fd-primary" checked={ids.includes(id)}
                    onChange={e => setIds(e.target.checked ? [...ids, id] : ids.filter(x => x !== id))} />
                  {label}
                </label>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 px-2 text-xs text-fd-muted-foreground">
              <span>{ids.length} selected</span>
              <div className="flex gap-4">
                {ids.length < features.length && (
                  <button type="button" onClick={() => setIds(features.map(f => f.id))}
                    className="cursor-pointer py-2 underline">Select all</button>
                )}
                {ids.length > 0 && (
                  <button type="button" onClick={() => setIds([])}
                    className="cursor-pointer py-2 underline">Clear all</button>
                )}
              </div>
            </div>
          </fieldset>
        )}
      </div>
      {framework === "Vite" && <p>Include <code>"node"</code> alongside <code>"vite/client"</code> in compilerOptions.types in tsconfig.app.json.</p>}
      {framework === "React Router" && <p>Use your registered home route file. The example assumes your app directory is src/.</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
        <h3 className="text-lg font-semibold tracking-tight">1. Install the editor</h3>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-fd-muted-foreground">
          <input type="checkbox" checked={direct} onChange={e => setDirect(e.target.checked)} className="accent-fd-primary" />
          Use direct URLs
        </label>
      </div>
      <Snippet key={provider + ids.join()} code={install}>
        <div role="group" aria-label="Package manager" className="flex gap-3 sm:gap-5">
          {Object.keys(runners).map(name => (
            <button key={name} type="button" aria-pressed={manager === name}
              onClick={() => setManager(name as keyof typeof runners)}
              className="h-11 cursor-pointer border-b-2 border-transparent font-medium text-fd-muted-foreground hover:text-fd-foreground aria-pressed:border-fd-primary aria-pressed:text-fd-foreground">
              {name}
            </button>
          ))}
        </div>
      </Snippet>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">Install with AI</span>
        <div className="flex items-center gap-3">
          <a href="/docs/agents" className="text-xs text-fd-muted-foreground">Agent guide</a>
          <PromptButton prompt={prompt} />
        </div>
      </div>
      {body && <>
        <h3 className={heading}>2. Replace the contents of this file</h3>
        {ids.includes("ai") && <p>Connect <code>/api/ai</code> to a <a href="/docs/ai#backend-contract">streaming endpoint</a>. Keep provider keys on the server.</p>}
        {ids.includes("collaboration") && <p>Start the <a href="/docs/backend">example server</a> on port 8001. Replace the local URL and example room and configure <a href="/docs/collaboration">authentication</a> before deployment.</p>}
        {ids.includes("media") && <p>Files expire on reload. Add <a href="/docs/blocks#store-uploads">uploadFile</a> for permanent storage.</p>}
        <Snippet key={ids.join()} title="src/components/block-editor-body.tsx" code={body} />
      </>}
      <h3 className={heading}>{ids.length ? 3 : 2}. Render the editor</h3>
      <Snippet key={framework} title={pages[framework]} code={page} />
      <p>Run <code>{manager} run dev</code> and type <kbd>/</kbd> on an empty line to insert a block.</p>
      <Preview addons={selected.filter(f => f.module).map(f => f.id).join(",")} />
      {(ids.includes("export") || ids.includes("collaboration")) && <p>The playground manages export and shared rooms separately.</p>}
    </div>
  );
}
