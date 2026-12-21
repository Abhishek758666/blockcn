export const faqItems = [
  {
    title: "What is Blockcn?",
    content:
      "Blockcn is a Notion-style block editor distributed as a shadcn/ui registry. It's built on Tiptap and ProseMirror, and `shadcn add` copies its source straight into your project — the editor, its slash menu, toolbars and blocks become files you own and can change.",
  },
  {
    title: "How is this different from installing an editor package?",
    content:
      "There's no package to import and no version to upgrade. The code lives in your src/ folder, so you change behavior by editing a file instead of waiting on a release — and it themes itself from the CSS variables your shadcn setup already has.",
  },
  {
    title: "Which frameworks does it work with?",
    content:
      'Any React project with Tailwind CSS v4 and shadcn/ui, including Vite and Next.js. In the Next.js App Router, render the editor from a client component ("use client").',
  },
  {
    title: "Can I install only part of it?",
    content:
      "Yes. Install the editor first, then add tables, Ask AI, or collaboration individually. Each add-on is a single shadcn command that brings its own blocks, slash-menu entries, and toolbar — leave out what you don't need.",
  },
  {
    title: "Does Ask AI need a specific AI provider?",
    content:
      "No. The Ask AI add-on ships the client only: point it at any endpoint that accepts { action, text, instruction, param, context } and streams plain text back. Use OpenAI, Anthropic, Gemini, or a local model — your key stays on your server.",
  },
  {
    title: "Do I need Tiptap Cloud for collaboration?",
    content:
      "No. The collaboration add-on syncs over Yjs through any Hocuspocus server, which you can self-host for free — or use Tiptap Cloud if you'd rather not run one. Add authentication on your server before opening it to the public.",
  },
] as const;

/** FAQ answers in JSON-LD should be plain text. */
export function faqAnswerText(content: string) {
  return content.replaceAll("`", "");
}
