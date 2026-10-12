import Link from 'next/link';
import {
  ArrowRight,
  Blocks,
  BookOpen,
  Code2,
  Palette,
  PenTool,
  Server,
  Sparkles,
  Table2,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { CopyCommand } from '@/components/copy-command';

const INSTALL = 'npx shadcn@latest add https://blockycn.vercel.app/r/editor-shell.json';

const steps = [
  {
    title: 'Init shadcn',
    body: 'Any Next.js or Vite app on Tailwind CSS v4 with a src/ directory and the @ alias.',
    code: 'npx shadcn@latest init',
  },
  {
    title: 'Add the editor',
    body: 'Copies the editor source into src/ and installs Tiptap for you.',
    code: 'npx shadcn@latest add …/editor-shell.json',
  },
  {
    title: 'Render it',
    body: 'useEditor() + <Editor />. Type / for blocks, select text for the toolbar.',
    code: '<Editor editor={editor}>…</Editor>',
  },
];

const features: { icon: ReactNode; title: string; body: string; href: string }[] = [
  {
    icon: <Blocks />,
    title: 'Core blocks',
    body: 'Headings, lists, to-dos, quotes, callouts, toggles, highlighted code, slash menu, drag handle and outline.',
    href: '/docs/basic',
  },
  {
    icon: <Table2 />,
    title: 'Tables and media',
    body: 'Tables with a row/column toolbar, plus image, video, audio, file and link blocks.',
    href: '/docs/blocks',
  },
  {
    icon: <PenTool />,
    title: 'Whiteboard and export',
    body: 'Excalidraw drawings inline, and one-click export to HTML or Markdown.',
    href: '/docs/blocks',
  },
  {
    icon: <Sparkles />,
    title: 'Ask AI',
    body: 'Rewrite, summarize and generate. Streams a preview, applies only on accept.',
    href: '/docs/ai',
  },
  {
    icon: <Users />,
    title: 'Collaboration',
    body: 'Real-time editing with Yjs and Hocuspocus, including presence and remote carets.',
    href: '/docs/collaboration',
  },
  {
    icon: <Server />,
    title: 'Example backend',
    body: 'One Express server for the AI endpoint and the collaboration socket.',
    href: '/docs/backend',
  },
];

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      {/* Hero */}
      <section className="relative overflow-hidden border-b">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-60 [background-image:linear-gradient(to_right,var(--color-fd-border)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-fd-border)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 left-1/2 h-[28rem] w-[48rem] -translate-x-1/2 rounded-full bg-fd-primary/20 blur-3xl"
        />
        <div className="relative mx-auto flex max-w-3xl flex-col items-center px-4 pt-20 pb-16 text-center sm:pt-28">
          <span className="mb-6 inline-flex items-center gap-2 rounded-full border bg-fd-card px-3 py-1 text-xs font-medium text-fd-muted-foreground">
            <span className="size-1.5 rounded-full bg-fd-primary" />
            Built on Tiptap · styled by your shadcn theme
          </span>
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Add a Notion-style editor to your app in{' '}
            <span className="text-fd-primary">five minutes</span>
          </h1>
          <p className="mt-5 max-w-xl text-base text-fd-muted-foreground text-pretty sm:text-lg">
            blockcn installs as source code with one shadcn command. No SDK, no lock-in: the editor lives in
            your repo and you change it like any other component.
          </p>

          <div className="mt-8 w-full max-w-xl">
            <CopyCommand command={INSTALL} />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/docs/quick-start"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-fd-primary px-5 text-sm font-medium text-fd-primary-foreground transition-opacity hover:opacity-90"
            >
              Quick start <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/docs"
              className="inline-flex h-10 items-center gap-2 rounded-full border bg-fd-card px-5 text-sm font-medium transition-colors hover:bg-fd-accent"
            >
              <BookOpen className="size-4" /> Read the docs
            </Link>
          </div>
        </div>
      </section>

      {/* Three steps */}
      <section className="mx-auto w-full max-w-5xl px-4 py-16">
        <h2 className="text-center text-2xl font-semibold tracking-tight">Three steps to a working editor</h2>
        <p className="mt-2 text-center text-fd-muted-foreground">Works the same in Next.js (App Router) and React + Vite.</p>
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step.title} className="flex flex-col rounded-xl border bg-fd-card p-5">
              <span className="flex size-8 items-center justify-center rounded-full bg-fd-primary/10 text-sm font-semibold text-fd-primary">
                {i + 1}
              </span>
              <h3 className="mt-4 font-semibold">{step.title}</h3>
              <p className="mt-1 flex-1 text-sm text-fd-muted-foreground">{step.body}</p>
              <code className="mt-4 truncate rounded-md border bg-fd-muted px-3 py-2 font-mono text-xs">{step.code}</code>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex justify-center">
          <Link href="/docs/quick-start" className="inline-flex items-center gap-1 text-sm font-medium text-fd-primary hover:underline">
            Follow the full quick start <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="border-t bg-fd-card/40">
        <div className="mx-auto w-full max-w-5xl px-4 py-16">
          <h2 className="text-center text-2xl font-semibold tracking-tight">Start small, add what you need</h2>
          <p className="mt-2 text-center text-fd-muted-foreground">
            editor-shell is the text editor. Media, the whiteboard, export, tables, math, columns, mentions, a table of contents, Ask AI and collaboration are separate installs. Register each extension before it shows up.
          </p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <Link
                key={f.title}
                href={f.href}
                className="group rounded-xl border bg-fd-background p-5 transition-colors hover:border-fd-primary/50"
              >
                <span className="flex size-9 items-center justify-center rounded-lg border bg-fd-card text-fd-primary [&_svg]:size-4.5">
                  {f.icon}
                </span>
                <h3 className="mt-4 flex items-center gap-1 font-semibold">
                  {f.title}
                  <ArrowRight className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                </h3>
                <p className="mt-1 text-sm text-fd-muted-foreground">{f.body}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Own the code */}
      <section className="border-t">
        <div className="mx-auto grid w-full max-w-5xl gap-4 px-4 py-16 md:grid-cols-2">
          <div className="rounded-xl border bg-fd-card p-6">
            <Code2 className="size-5 text-fd-primary" />
            <h3 className="mt-3 font-semibold">You own every line</h3>
            <p className="mt-1 text-sm text-fd-muted-foreground">
              Files land in <code className="font-mono">src/components/editor</code> and{' '}
              <code className="font-mono">src/editor-core</code>. Rename, restyle, delete. Nothing is hidden in
              node_modules.
            </p>
          </div>
          <div className="rounded-xl border bg-fd-card p-6">
            <Palette className="size-5 text-fd-primary" />
            <h3 className="mt-3 font-semibold">Matches your theme</h3>
            <p className="mt-1 text-sm text-fd-muted-foreground">
              The editor reads your shadcn CSS variables in light and dark mode, and its primitives stay out of your
              own <code className="font-mono">components/ui</code>.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
