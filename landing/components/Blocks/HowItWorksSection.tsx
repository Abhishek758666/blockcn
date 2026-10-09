"use client";

import Text from "../ui/text";
import { CopyCommand } from "@/components/copy-command";
import { installCommand } from "@/lib/registry";
import { Card, CardContent } from "@/components/ui/card";
import { FolderCode } from "lucide-react";
import { motion } from "motion/react";

const steps = [
  {
    label: "01",
    title: "Set up shadcn",
    description:
      "Any React project with Tailwind CSS v4 — a new Vite or Next.js app, or one you already have.",
    render: () => <CopyCommand command="npx shadcn@latest init" />,
  },
  {
    label: "02",
    title: "Add the editor",
    description:
      "Real files, not a dependency — src/editor-core/ and src/components/editor/ land in your repo, ready to edit.",
    render: () => <CopyCommand command={installCommand("editor-shell")} />,
  },
  {
    label: "03",
    title: "Drop in <Editor />",
    description:
      "Compose the parts you want. It follows the CSS variables your shadcn theme already defines — light and dark.",
    render: () => (
      <div className="flex items-center gap-2 rounded-xl border bg-card px-4 py-3 font-mono text-[13px] text-muted-foreground">
        <FolderCode className="size-4 shrink-0 text-primary" />
        <span className="text-primary">{"<Editor"}</span>
        <span className="text-foreground">{"editor={editor} />"}</span>
      </div>
    ),
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="w-full border-x border-b px-6 scroll-mt-24"
    >
      <div className="px-4 border-x py-12">
        <motion.div
          className="text-center mb-16"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <Text variant="heading2" className="mx-auto">
            Install it like a component
          </Text>
          <Text variant="base">
            Not a dependency. Three steps from an empty page to a Notion-style
            editor you can change line by line.
          </Text>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((step, index) => (
            <motion.div
              key={step.label}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{
                duration: 0.6,
                delay: index * 0.15,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <Card className="h-full border border-neutral-200 dark:border-neutral-800 transition-all duration-300 hover:shadow-lg">
                <CardContent className="flex h-full flex-col gap-3 p-6">
                  <span className="font-mono text-sm font-semibold text-primary">
                    {step.label}
                  </span>
                  <h3 className="text-xl font-bold text-neutral-800 dark:text-neutral-100">
                    {step.title}
                  </h3>
                  <p className="text-sm text-neutral-600 dark:text-neutral-300">
                    {step.description}
                  </p>
                  <div className="mt-auto pt-2">{step.render()}</div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
