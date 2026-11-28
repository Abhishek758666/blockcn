import { DOCS_URL, GITHUB_URL } from "@/lib/site";
import Text from "../ui/text";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const items = [
  {
    title: "What is blockcn?",
    content:
      "blockcn is a Notion-style block editor distributed as a shadcn/ui registry. It's built on Tiptap and ProseMirror, and `shadcn add` copies its source straight into your project — the editor, its slash menu, toolbars and blocks become files you own and can change.",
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
];

export function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-24 relative border-b border-x w-full">

      <div className="px-6 pb-10 pt-16 border-b text-center sm:pt-20">
        <Text variant="heading2" className="mx-auto">
          Frequently Asked Questions
        </Text>
        <Text
          variant="base"
          className="mt-3 max-w-md"
        >
          Answers to common questions about blockcn and its features. Anything
          else? Read the{" "}
          <a href={DOCS_URL} className="underline underline-offset-4">
            docs
          </a>{" "}
          or{" "}
          <a href={`${GITHUB_URL}/issues`} className="underline underline-offset-4">
            open an issue on GitHub
          </a>
          .
        </Text>
      </div>


      <div className="px-6 py-10 sm:py-12">
        <Accordion className="mx-auto w-full max-w-3xl gap-3">
          {items.map((item) => (
            <AccordionItem
              key={item.title}
              value={item.title}
              className="rounded-lg border border-gray-200 bg-white px-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] not-last:border-b dark:border-white/10 dark:bg-neutral-900"
            >
              <AccordionTrigger className="items-center py-3.5 text-[15px] font-medium text-gray-900 hover:no-underline dark:text-gray-100 **:data-[slot=accordion-trigger-icon]:text-gray-400">
                {item.title}
              </AccordionTrigger>
              <AccordionContent className="pb-4 text-sm leading-6 text-gray-500 dark:text-gray-400">
                {item.content}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
