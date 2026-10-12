"use client";

import Text from "../ui/text";
import { CopyCommand } from "@/components/copy-command";
import { installCommand } from "@/lib/registry";
import { FolderCode } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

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
      <div className="flex items-center gap-2 overflow-x-auto rounded-xl border bg-card px-4 py-3 font-mono text-[12px] whitespace-nowrap text-muted-foreground">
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
      <div className="border-x">
        <motion.div
          className="text-center mb-16"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <Text variant="heading2" className="mx-auto pt-12">
            Install it like a component
          </Text>
          <Text variant="base">
            Not a dependency. Three steps from an empty page to a Notion-style
            editor you can change line by line.
          </Text>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 relative z-10 border-t">
          {steps.map((step, index) => (
            <Step key={step.label} {...step} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}

const Step = ({
  label,
  title,
  description,
  render,
  index,
}: {
  label: string;
  title: string;
  description: string;
  render: () => React.ReactNode;
  index: number;
}) => {
  return (
    <motion.div
      className={cn(
        "flex flex-col md:border-r py-10 relative group/feature dark:border-neutral-800",
        index === 0 && "md:border-l dark:border-neutral-800",
      )}
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{
        duration: 0.5,
        delay: index * 0.15,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      <div className="opacity-0 group-hover/feature:opacity-50 dark:group-hover/feature:opacity-100 transition duration-200 absolute inset-0 h-full w-full bg-linear-to-t from-blue-100 dark:from-blue-800/20 to-transparent pointer-events-none" />
      <div className="mb-4 relative z-10 px-10 font-mono text-sm font-semibold text-neutral-600 dark:text-neutral-400 group-hover/feature:text-primary group-hover/feature:scale-101 transition duration-200">
        {label}
      </div>
      <div className="text-lg font-bold mb-2 relative z-10 px-10">
        <div className="absolute left-0 inset-y-0 h-6 group-hover/feature:h-8 w-1 rounded-tr-full rounded-br-full bg-neutral-300 dark:bg-neutral-700 group-hover/feature:bg-primary transition-all duration-200 origin-center" />
        <span className="group-hover/feature:translate-x-2 transition duration-200 inline-block text-neutral-800 dark:text-neutral-100">
          {title}
        </span>
      </div>
      <p className="text-sm text-neutral-600 dark:text-neutral-300 max-w-xs relative z-10 px-10">
        {description}
      </p>
      <div className="mt-auto pt-6 relative z-10 px-10">{render()}</div>
    </motion.div>
  );
};
