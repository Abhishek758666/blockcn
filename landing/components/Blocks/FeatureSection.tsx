"use client";

import { cn } from "@/lib/utils";
import {
  Heading1,
  ImageIcon,
  LayoutGrid,
  ListTodo,
  Sparkles,
  Users,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import Text from "../ui/text";

const features: {
  title: string;
  description: string;
  visual: ReactNode;
}[] = [
  {
    title: "Ask AI",
    description:
      "Rewrite, summarize, or translate in the page. Bring your own model, then accept or reject the result.",
    visual: <AskAIVisual />,
  },
  {
    title: "Live collaboration",
    description:
      "Edit together with live cursors, names, and presence. Self-host it, or point it at the cloud.",
    visual: <CollabVisual />,
  },
  {
    title: "Slash commands",
    description:
      "Type / to insert a block, then drag the handle to reorder it.",
    visual: <SlashVisual />,
  },
  {
    title: "Media and tables",
    description:
      "Images, real tables, and whiteboards live in the page with the rest of the document.",
    visual: <MediaVisual />,
  },
];

export function FeaturesSection() {
  return (
    <section
      id="features"
      className="w-full scroll-mt-24 border-x border-b px-6"
    >
      <div className="border-x px-14 relative">
        <div
              className="w-10 h-full absolute top-0 left-0 scroll-mt-24 border-r bg-[repeating-linear-gradient(45deg,transparent,transparent_6px,var(--border)_6px,var(--border)_7px)]"

        />
          <div
              className="w-10 h-full absolute top-0 right-0 scroll-mt-24 border-l bg-[repeating-linear-gradient(45deg,transparent,transparent_6px,var(--border)_6px,var(--border)_7px)]"

        />
        <motion.div
          className="px-6 pt-16 pb-14 text-center"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <Text variant="heading2" className="mx-auto">
            Everything a real editor needs.
          </Text>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-muted-foreground">
            Blocks, AI, and live collaboration. Install only the pieces your
            product needs.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 gap-px border-t bg-border md:grid-cols-2">
          {features.map((feature, index) => (
            <FeatureCard key={feature.title} {...feature} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}

function FeatureCard({
  title,
  description,
  visual,
  index,
}: {
  title: string;
  description: string;
  visual: ReactNode;
  index: number;
}) {
  const reduce = useReducedMotion() === true;

  return (
    <motion.div
      className="flex h-full flex-col bg-background"
      initial={{ opacity: reduce ? 1 : 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{
        duration: reduce ? 0 : 0.5,
        delay: reduce ? 0 : index * 0.08,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      <div className="flex min-h-72 flex-1 items-center justify-center px-8 py-10">
        {visual}
      </div>
      <div className="px-8 pb-10">
        <h3 className="text-base font-semibold tracking-tight text-foreground">
          {title}
        </h3>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
    </motion.div>
  );
}

function AskAIVisual() {
  return (
    <div className="flex w-full max-w-md flex-col gap-3">
      <div className="flex items-end justify-end gap-2">
        <div className="max-w-[16rem] rounded-2xl rounded-br-md bg-primary px-4 py-3 text-sm leading-6 text-primary-foreground">
          Rewrite this paragraph so it reads shorter.
        </div>
        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-neutral-800 text-[11px] font-medium text-white dark:bg-neutral-200 dark:text-neutral-900">
          A
        </div>
      </div>
      <div className="flex items-end gap-2">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-full border bg-background">
          <Sparkles className="size-3.5 text-primary" />
        </div>
        <div className="max-w-[18rem] rounded-2xl rounded-bl-md border bg-background px-4 py-3 text-sm leading-6 text-muted-foreground shadow-sm">
          Here’s a tighter version. Accept it to drop the text into the page.
        </div>
      </div>
    </div>
  );
}

function CollabVisual() {
  const people = [
    { name: "L", color: "bg-sky-500", position: "top-[8%] left-1/2 -translate-x-1/2" },
    { name: "M", color: "bg-indigo-400", position: "top-1/2 right-[6%] -translate-y-1/2" },
    { name: "K", color: "bg-emerald-500", position: "bottom-[10%] left-[12%]" },
  ];

  return (
    <div className="relative size-56">
      <div className="absolute inset-0 rounded-full border border-neutral-200 dark:border-white/10" />
      <div className="absolute inset-8 rounded-full border border-neutral-200 dark:border-white/10" />
      <div className="absolute inset-[4.5rem] rounded-full border border-neutral-200 dark:border-white/10" />
      <div className="absolute top-1/2 left-1/2 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <Users className="size-5" />
      </div>
      {people.map((person) => (
        <div
          key={person.name}
          className={cn(
            "absolute flex size-8 items-center justify-center rounded-full text-[11px] font-medium text-white",
            person.color,
            person.position,
          )}
        >
          {person.name}
        </div>
      ))}
    </div>
  );
}

function SlashVisual() {
  const items = [
    { icon: Heading1, label: "Heading 1" },
    { icon: ListTodo, label: "To-do list" },
    { icon: ImageIcon, label: "Image" },
    { icon: LayoutGrid, label: "Table" },
  ];

  return (
    <div className="w-full max-w-xs overflow-hidden rounded-xl border bg-background shadow-sm">
      <div className="border-b px-3 py-2 font-mono text-xs text-muted-foreground">
        <span className="text-primary">/</span> block
      </div>
      {items.map((item, index) => (
        <div
          key={item.label}
          className={cn(
            "flex items-center gap-2 px-3 py-2 text-sm",
            index === 0 && "bg-primary/10 text-primary",
          )}
        >
          <item.icon className="size-3.5 shrink-0" />
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

function MediaVisual() {
  const cells = ["Name", "Type", "Status", "Cover", "Image", "Ready"];

  return (
    <div className="flex w-full max-w-sm flex-col gap-3">
      <div className="relative h-28 overflow-hidden rounded-xl border bg-linear-to-br from-primary/25 via-sky-100 to-background shadow-sm dark:via-primary/15 dark:to-background">
        <svg
          viewBox="0 0 120 48"
          className="absolute inset-x-4 top-5 h-10 text-primary/70"
          fill="none"
          aria-hidden
        >
          <path
            d="M2 32c14-18 22-18 32-4s16 16 28 0 18-20 28-6 16 18 28 4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
        <ImageIcon className="absolute right-3 bottom-3 size-4 text-primary" />
      </div>
      <div className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border bg-border shadow-sm">
        {cells.map((cell, index) => (
          <div
            key={cell}
            className={cn(
              "bg-background px-3 py-2.5 text-xs text-muted-foreground",
              index < 3 && "bg-muted font-medium text-foreground",
            )}
          >
            {cell}
          </div>
        ))}
      </div>
    </div>
  );
}
