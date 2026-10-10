"use client";

import { cn } from "@/lib/utils";
import {
  FileDown,
  LayoutGrid,
  Sparkles,
  SquareSlash,
  Type,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import Text from "../ui/text";

export function FeaturesSection() {
  const features = [
    {
      title: "Slash commands & drag handles",
      description:
        "Type / and pick a block — heading, checklist, table, image, whiteboard. Grab the handle to reorder, or use the block menu to turn into, duplicate, or delete.",
      icon: <SquareSlash />,
    },
    {
      title: "Floating formatting",
      description:
        "Select text and the toolbar is right there — bold, italic, code, color, highlight, alignment and links. No modal, no menu-diving.",
      icon: <Type />,
    },
    {
      title: "Media, tables & whiteboards",
      description:
        "Image, video, audio, file and link blocks with their own inline chrome, real tables with row/column controls, and an Excalidraw block for diagrams.",
      icon: <LayoutGrid />,
    },
    {
      title: "Ask AI, Notion-style",
      description:
        "Improve, rewrite, translate, summarize or generate. Responses type into the page as a preview you accept or reject — and you bring your own model backend.",
      icon: <Sparkles />,
    },
    {
      title: "Real-time collaboration",
      description:
        "Edit together over Yjs with live cursors, names, and presence. Self-host a free Hocuspocus server, or point it at Tiptap Cloud.",
      icon: <Users />,
    },
    {
      title: "Export, your way",
      description:
        "Ship the document out as clean HTML or Markdown — whiteboards flatten to images automatically.",
      icon: <FileDown />,
    },
  ];
  return (
    <div
      id="features"
      className="w-full border-x border-b px-6"
    >
      <div className="border-x">

      <motion.div
        className="text-center mb-16"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.5 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <Text variant="heading2" className="mx-auto pt-12">
          Everything a real editor needs.
        </Text>
        <Text variant="base">
          Nothing you didn&apos;t ask for. Start with the core editor and add
          only the blocks your product needs.
        </Text>
      </motion.div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 relative z-10">
        {features.map((feature, index) => (
          <Feature key={feature.title} {...feature} index={index} />
        ))}
      </div>
    </div>
    </div>

  );
}

const Feature = ({
  title,
  description,
  icon,
  index,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  index: number;
}) => {
  return (
    <motion.div
      className={cn(
        "flex flex-col lg:border-r  py-10 relative group/feature dark:border-neutral-800",
        (index === 0 || index === 3) && "lg:border-l dark:border-neutral-800",
        index < 3 && "lg:border-b dark:border-neutral-800",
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
      {index < 3 && (
        <div className="opacity-0 group-hover/feature:opacity-100 transition duration-200 absolute inset-0 h-full w-full bg-linear-to-t from-blue-100 dark:from-blue-800/20 to-transparent pointer-events-none" />
      )}
      {index >= 3 && (
        <div className="opacity-0 group-hover/feature:opacity-100 transition duration-200 absolute inset-0 h-full w-full bg-linear-to-b from-blue-100 dark:from-blue-800/20 to-transparent pointer-events-none" />
      )}
      <div className="mb-4 relative z-10 px-10 text-neutral-600 dark:text-neutral-400 group-hover/feature:text-primary group-hover/feature:scale-101 transition duration-200">
        {icon}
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
    </motion.div>
  );
};
