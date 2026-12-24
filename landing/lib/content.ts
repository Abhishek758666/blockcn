import { DOCS_ORIGIN, DOCS_URL, GITHUB_URL, PLAYGROUND_URL } from "@/lib/site"
import { REGISTRY_URL, installCommand } from "@/lib/registry"

export const people = {
  maya: { name: "Maya Chen", initials: "MC", color: "#437cfc" },
  daniel: { name: "Daniel Okonkwo", initials: "DO", color: "#12c97a" },
  amara: { name: "Amara Shah", initials: "AS", color: "#f59e0b" },
  jonah: { name: "Jonah Park", initials: "JP", color: "#f43f6e" },
} as const

export type PersonKey = keyof typeof people

export const navLinks = [
  { id: "features", label: "Features" },
  { id: "how-it-works", label: "Install" },
  { id: "addons", label: "Add-ons" },
  { id: "faq", label: "Faqs" },
] as const

export const hero = {
  badge: { tag: "New", text: "Ask AI and live collaboration" },
  title: ["Notion-style editor", "Free and open source"],
  subtitle: [
    "Blockcn is a React block editor with AI, live collaboration, and more, built on Tiptap for shadcn devs. Install it with one shadcn command and own every line of code.",
  ],
  cta: "Playground",
  ctaHref: PLAYGROUND_URL,
  docs: "Docs",
  docsHref: DOCS_URL,
}

export const features = {
  title: ["Everything a Notion-style", "editor needs"],
  subtitle: "Slash commands, AI, live collaboration, media, and export. Install only the pieces your product needs.",
  blocks: [
    { name: "Heading", preview: "Type /heading to start a section", time: "H1" },
    { name: "To-do list", preview: "Check items off without leaving the page", time: "List" },
    { name: "Callout", preview: "Highlight a note, warning, or tip", time: "Note" },
    { name: "Code block", preview: "Keep snippets next to the writing", time: "Code" },
    { name: "Whiteboard", preview: "Drop an Excalidraw canvas into the page", time: "Draw" },
  ],
  cards: {
    slash: {
      title: "Slash commands and drag handles",
      body: "Type / to insert a block, then drag the handle to reorder it. The menu, chrome, and schema live in your repo.",
    },
    collab: {
      title: "Live collaboration",
      body: "Edit together with live cursors, names, and presence. Self-host Hocuspocus, or point it at Tiptap Cloud.",
    },
    ai: {
      title: "Ask AI in the page",
      body: "Rewrite, summarize, or translate without leaving the document. Bring your own model, then accept or reject the result.",
    },
    media: {
      title: "Media, tables, and whiteboards",
      body: "Images, real tables, and Excalidraw canvases live in the page with the rest of the document.",
    },
    export: {
      title: "HTML and Markdown export",
      body: "Turn any page into clean HTML or Markdown for your API, CMS, or repo. The files stay yours.",
    },
  },
}

export const howItWorks = {
  title: "Install the editor in three steps",
  subtitle: "From a shadcn project to a Notion-style editor whose source lives in your repo.",
}

export const steps = [
  {
    n: "01",
    title: "Set up shadcn",
    body: "Any React project with Tailwind CSS v4 — a new Vite or Next.js app, or one you already have.",
    points: [
      "Works with Vite and the Next.js App Router",
      "Uses the CSS variables your theme already defines",
      "No extra SDK and no hosted editor account",
    ],
    command: "npx shadcn@latest init",
  },
  {
    n: "02",
    title: "Add the editor",
    body: "Real files, not a dependency — src/editor-core/ and src/components/editor/ land in your repo, ready to edit.",
    points: [
      "One shadcn command copies the source",
      "Slash menu, drag handle, and toolbars included",
      "Change behavior by editing a file",
    ],
    command: installCommand("editor-shell"),
  },
  {
    n: "03",
    title: "Drop in <Editor />",
    body: "Compose the parts you want. It follows the CSS variables your shadcn theme already defines — light and dark.",
    points: [
      "Render it from a client component in Next.js",
      "Add tables, Ask AI, or collaboration later",
      "No version to upgrade — it's your code now",
    ],
    command: installCommand("all"),
  },
] as const

export const integrations = {
  title: ["Blocks for the", "pages you already write"],
  subtitle:
    "Headings, lists, tables, media, and whiteboards install as files. Add tables, Ask AI, or collaboration when the product needs them.",
  rows: [
    ["Paragraph", "Heading", "Bullet list", "Numbered list", "To-do", "Quote", "Callout", "Toggle", "Code", "Divider"],
    ["Image", "Video", "File", "Table", "Whiteboard", "Mention", "Link", "Emoji", "Math", "Columns"],
    ["Ask AI", "Comments", "Suggestions", "Versions", "Collaboration", "Export", "Outline", "Slash menu", "Drag handle", "Toolbar"],
  ],
  moreHref: DOCS_URL,
  moreLabel: "See every block",
}

export const stats = {
  title: ["Own the source", "from the first", "install"],
  body: "Blockcn copies the Tiptap schema, drag-and-drop logic, and shadcn chrome into your repo, under your version control.",
  items: [
    { value: 1, format: "int", suffix: "", label: "shadcn command installs the editor" },
    { value: 100, format: "int", suffix: "%", label: "of the source lands in your repo" },
    { value: 4, format: "int", suffix: "", label: "registry items: editor, tables, AI, collab" },
    { value: 0, format: "int", suffix: "", label: "packages to upgrade after you install" },
  ],
} as const

export const customers = {
  title: "Own the Tiptap source in your repo",
  subtitle: "A typical editor SDK stays in node_modules. Blockcn copies the files into src/, so you change behavior by editing a file.",
  featured: {
    company: "Blockcn",
    quote:
      "The schema, the drag handle, and the chrome land in your repo. Then you change them — no wait on a release, no vendor lock-in.",
    name: "MIT licensed",
    role: "Installed with shadcn/ui, themed with your CSS variables",
    metrics: [
      { value: "src/", label: "where the editor lives after install" },
      { value: "MIT", label: "license, free to ship in your product" },
      { value: "1 cmd", label: "to add the editor or every add-on" },
    ],
  },
  quotes: [
    {
      quote: "There's no package to import and no version to upgrade. The code lives in your src/ folder.",
      name: "Own the code",
      role: "shadcn add, not npm install",
      initials: "OC",
    },
    {
      quote: "Theming comes from the CSS variables your shadcn setup already has, in light and dark.",
      name: "Your theme",
      role: "No JS config object",
      initials: "YT",
    },
    {
      quote: "Ask AI ships the client only. Point it at any endpoint that streams text — your key stays on your server.",
      name: "Bring your model",
      role: "OpenAI, Anthropic, Gemini, or local",
      initials: "AI",
    },
    {
      quote: "Collaboration syncs over Yjs through any Hocuspocus server you can self-host, or Tiptap Cloud.",
      name: "Real-time editing",
      role: "Live cursors, names, and presence",
      initials: "RT",
    },
    {
      quote: "Install the editor first, then add tables, Ask AI, or collaboration individually.",
      name: "Install only what you need",
      role: "Each add-on is one command",
      initials: "IN",
    },
    {
      quote: "Any React project with Tailwind CSS v4 and shadcn/ui, including Vite and Next.js.",
      name: "Fits your stack",
      role: "Client component in the App Router",
      initials: "FS",
    },
  ],
}

export const faq = {
  title: ["Questions,", "answered"],
  subtitle: "Answers about the Blockcn editor. Anything else? Read the docs or open an issue on GitHub.",
  docsHref: DOCS_URL,
  docsLabel: "Read the docs",
  issuesHref: `${GITHUB_URL}/issues`,
  comparisonHref: `${DOCS_ORIGIN}/docs/comparison`,
  items: [
    {
      q: "What is Blockcn?",
      a: "Blockcn is a Notion-style block editor distributed as a shadcn/ui registry. It's built on Tiptap and ProseMirror, and shadcn add copies its source straight into your project — the editor, its slash menu, toolbars and blocks become files you own and can change.",
    },
    {
      q: "How is this different from installing an editor package?",
      a: "There's no package to import and no version to upgrade. The code lives in your src/ folder, so you change behavior by editing a file instead of waiting on a release — and it themes itself from the CSS variables your shadcn setup already has.",
    },
    {
      q: "Which frameworks does it work with?",
      a: 'Any React project with Tailwind CSS v4 and shadcn/ui, including Vite and Next.js. In the Next.js App Router, render the editor from a client component ("use client").',
    },
    {
      q: "Can I install only part of it?",
      a: "Yes. Install the editor first, then add tables, Ask AI, or collaboration individually. Each add-on is a single shadcn command that brings its own blocks, slash-menu entries, and toolbar — leave out what you don't need.",
    },
    {
      q: "Does Ask AI need a specific AI provider?",
      a: "No. The Ask AI add-on ships the client only: point it at any endpoint that accepts { action, text, instruction, param, context } and streams plain text back. Use OpenAI, Anthropic, Gemini, or a local model — your key stays on your server.",
    },
    {
      q: "Do I need Tiptap Cloud for collaboration?",
      a: "No. The collaboration add-on syncs over Yjs through any Hocuspocus server, which you can self-host for free — or use Tiptap Cloud if you'd rather not run one. Add authentication on your server before opening it to the public.",
    },
  ],
}

export const cta = {
  title: ["Install the editor", "and own the code"],
  subtitle: ["Open the playground, or copy one shadcn command.", "The source lands in your repo."],
  primary: { label: "Open playground", href: PLAYGROUND_URL },
  secondary: { label: "View docs", href: DOCS_URL },
}

export const footer = {
  tagline: "A Notion-style block editor for shadcn/ui — installed into your repo, not your node_modules.",
  columns: [
    {
      title: "Product",
      links: [
        { href: "/#features", label: "Features" },
        { href: "/#how-it-works", label: "Install" },
        { href: "/#own-the-code", label: "Own the code" },
        { href: "/#addons", label: "Add-ons" },
        { href: "/#faq", label: "FAQ" },
      ],
    },
    {
      title: "Resources",
      links: [
        { href: DOCS_URL, label: "Docs", external: true },
        { href: `${DOCS_ORIGIN}/docs/comparison`, label: "Comparison", external: true },
        { href: PLAYGROUND_URL, label: "Playground", external: true },
        { href: GITHUB_URL, label: "GitHub", external: true },
      ],
    },
    {
      title: "Registry",
      links: [
        { href: `${REGISTRY_URL}/registry.json`, label: "Registry index", external: true },
        { href: `${REGISTRY_URL}/editor-shell.json`, label: "Editor", external: true },
        { href: `${REGISTRY_URL}/table-toolbar.json`, label: "Tables", external: true },
        { href: `${REGISTRY_URL}/ai-menu.json`, label: "Ask AI", external: true },
        { href: `${REGISTRY_URL}/collaboration.json`, label: "Collaboration", external: true },
      ],
    },
    {
      title: "Support",
      links: [
        { href: "/sponsor", label: "Sponsor" },
        { href: GITHUB_URL, label: "Star on GitHub", external: true },
        { href: `${GITHUB_URL}/issues`, label: "Issues", external: true },
      ],
    },
  ],
  copyright: `© ${new Date().getFullYear()} Blockcn · MIT License · Built with Tiptap and shadcn/ui`,
}
