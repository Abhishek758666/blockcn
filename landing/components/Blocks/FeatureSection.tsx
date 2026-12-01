"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  AskAIDemo,
  CollabDemo,
  DemoPlayback,
  ExportDemo,
  MediaDemo,
  SlashDemo,
} from "./feature-demos";
import Text from "../ui/text";

const EASE = [0.22, 1, 0.36, 1] as const;

const features: {
  title: string;
  description: string;
  /** Replays how the editor does it. Rests on its first frame; plays on hover, or in view on touch. */
  demo: ReactNode;
}[] = [
  {
    title: "Live collaboration",
    description:
      "Edit together with live cursors, names, and presence. Self-host it, or point it at the cloud.",
    demo: <CollabDemo />,
  },
  {
    title: "Ask AI",
    description:
      "Rewrite, summarize, or translate in the page. Bring your own model, then accept or reject the result.",
    demo: <AskAIDemo />,
  },
  {
    title: "Slash commands",
    description: "Type / to insert a block, then drag the handle to reorder it.",
    demo: <SlashDemo />,
  },
  {
    title: "Media and tables",
    description:
      "Images, real tables, and whiteboards live in the page with the rest of the document.",
    demo: <MediaDemo />,
  },
  {
    title: "HTML and Markdown export",
    description:
      "Turn any page into clean HTML or Markdown for your API, CMS, or repo.",
    demo: <ExportDemo />,
  },
];

export function FeaturesSection() {
  return (
    <section
      id="features"
      className="relative border-x border-b w-full scroll-mt-24 -mt-2"
    >
     
      <div className="relative isolate overflow-hidden">

        <motion.div
          className="px-6 pt-16 pb-12 text-center border-b"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.5, ease: EASE }}
        >
          <Text variant="heading2" className="mx-auto">
            Everything a real editor needs.
          </Text>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-muted-foreground">
            Blocks, AI, and live collaboration. Install only the pieces your
            product needs.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 gap-x-5 gap-y-12 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-x-6 lg:px-8 lg:py-16">
          {features.map((feature, index) => (
            <FeatureCard key={feature.title} {...feature} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}

const HOVER_QUERY = "(hover: hover) and (pointer: fine)";

/** True on devices with a real hover; touch screens play the demos in view. */
function useCanHover() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(HOVER_QUERY);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(HOVER_QUERY).matches,
    () => true,
  );
}

function FeatureCard({
  title,
  description,
  demo,
  index,
}: (typeof features)[number] & { index: number }) {
  const reduce = useReducedMotion() === true;
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.6 });
  const canHover = useCanHover();
  const [hovered, setHovered] = useState(false);
  const [rest, setRest] = useState(0);
  const playing = canHover ? hovered : inView;

  return (
    <motion.div
      ref={ref}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={() => {
        if (!hovered) return;
        setHovered(false);
        // Remount so the reset to frame 0 fades in instead of jumping
        setRest((count) => count + 1);
      }}
      className="flex flex-col"
      initial={{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{
        duration: reduce ? 0 : 0.5,
        delay: reduce ? 0 : index * 0.08,
        ease: EASE,
      }}
    >
      <div
        aria-hidden
        className="relative flex h-[300px] items-center justify-center overflow-hidden rounded-[28px] bg-[#f3f3f4] px-6 dark:bg-[#1c1c1f] sm:h-[340px]"
      >
        {/* Paused on the first frame; plays from the start on hover */}
        <motion.div
          key={rest}
          className="flex w-full items-center justify-center"
          initial={{ opacity: rest === 0 ? 1 : 0.4 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, ease: EASE }}
        >
          <DemoPlayback value={playing}>{demo}</DemoPlayback>
        </motion.div>
      </div>
      <div className="px-3 pt-6 text-center">
        <h3 className="text-[15px] font-semibold tracking-tight text-foreground">
          {title}
        </h3>
        <p className="mx-auto mt-2 max-w-[36ch] text-[13.5px] leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
    </motion.div>
  );
}
