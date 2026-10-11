import {
  Blocks,
  Code2,
  Package,
  PlusIcon,
  Sparkles,
  Users,
} from "lucide-react";

import Text from "../ui/text";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export function FaqSection() {
  const items = [
    {
      icon: Blocks,
      title: "What is blockcn?",
      content:
        "blockcn is a Notion-style block editor distributed as a shadcn/ui registry. It's built on Tiptap and ProseMirror, and `shadcn add` copies its source straight into your project — the editor, its slash menu, toolbars and blocks become files you own and can change.",
    },
    {
      icon: Package,
      title: "How is this different from installing an editor package?",
      content:
        "There's no package to import and no version to upgrade. The code lives in your src/ folder, so you change behavior by editing a file instead of waiting on a release — and it themes itself from the CSS variables your shadcn setup already has.",
    },
    {
      icon: Code2,
      title: "Which frameworks does it work with?",
      content:
        'Any React project with Tailwind CSS v4 and shadcn/ui, including Vite and Next.js. In the Next.js App Router, render the editor from a client component ("use client").',
    },
    {
      icon: Blocks,
      title: "Can I install only part of it?",
      content:
        "Yes. Install the editor first, then add tables, Ask AI, or collaboration individually. Each add-on is a single shadcn command that brings its own blocks, slash-menu entries, and toolbar — leave out what you don't need.",
    },
    {
      icon: Sparkles,
      title: "Does Ask AI need a specific AI provider?",
      content:
        "No. The Ask AI add-on ships the client only: point it at any endpoint that accepts { action, text, instruction, param, context } and streams plain text back. Use OpenAI, Anthropic, Gemini, or a local model — your key stays on your server.",
    },
    {
      icon: Users,
      title: "Do I need Tiptap Cloud for collaboration?",
      content:
        "No. The collaboration add-on syncs over Yjs through any Hocuspocus server, which you can self-host for free — or use Tiptap Cloud if you'd rather not run one. Add authentication on your server before opening it to the public.",
    },
  ];
  return (
    <div id="faq" className="px-6 border-x border-b scroll-mt-24">
      <div className="border-x py-12">
        <div className="text-center mb-16">
          <Text variant="heading2" className="mx-auto">
            Frequently Asked Questions
          </Text>
          <Text variant="base">
            Everything you need to know about blockcn before you install it.
          </Text>
        </div>
        <Accordion className="max-w-4xl mx-auto" defaultValue={["item-1"]}>
          {items.map((item, index) => (
            <AccordionItem key={index} value={`item-${index + 1}`}>
              <AccordionTrigger className="py-4 **:data-[slot=accordion-trigger-icon]:hidden">
                <span className="flex items-center gap-4">
                  <item.icon className="size-4 shrink-0" />
                  <span>{item.title}</span>
                </span>
                <PlusIcon className="text-muted-foreground pointer-events-none ml-auto size-4 shrink-0 transition-transform duration-200 group-aria-expanded/accordion-trigger:rotate-45" />
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                {item.content}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </div>
  );
}
