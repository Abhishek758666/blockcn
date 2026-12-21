"use client";

import Text from "../ui/text";
import { CopyCommand } from "@/components/copy-command";
import { installCommand } from "@/lib/registry";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

const EASE = [0.22, 1, 0.36, 1] as const;

const steps: {
  label: string;
  title: string;
  description: string;
  action: ReactNode;
}[] = [
  {
    label: "01",
    title: "Set up shadcn",
    description:
      "Any React project with Tailwind CSS v4 — a new Vite or Next.js app, or one you already have.",
    action: <CopyCommand command="npx shadcn@latest init" />,
  },
  {
    label: "02",
    title: "Add the editor",
    description:
      "Real files, not a dependency — src/editor-core/ and src/components/editor/ land in your repo, ready to edit.",
    action: <CopyCommand command={installCommand("editor-shell")} />,
  },
  {
    label: "03",
    title: "Drop in <Editor />",
    description:
      "Compose the parts you want. It follows the CSS variables your shadcn theme already defines — light and dark.",
    action: null,
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="relative w-full scroll-mt-24 border-x border-b"
    >

      <motion.div
        className="px-6 pt-16 text-center"
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.5 }}
        transition={{ duration: 0.5, ease: EASE }}
      >
        <Text variant="heading2" className="mx-auto">
          Install the Blockcn editor in three steps
        </Text>
        <Text variant="base">
          Three steps from a shadcn project to a Notion-style editor whose
          source lives in your repo.
        </Text>
      </motion.div>

      <div className="grid grid-cols-1 gap-12 px-4 pt-16 pb-16 sm:px-6 md:grid-cols-3 md:gap-6 md:pt-20">
        {steps.map((step, index) => (
          <Step
            key={step.label}
            {...step}
            index={index}
            connectToNext={index < steps.length - 1}
          />
        ))}
      </div>
    </section>
  );
}

function Step({
  label,
  title,
  description,
  action,
  index,
  connectToNext,
}: (typeof steps)[number] & { index: number; connectToNext: boolean }) {
  const reduce = useReducedMotion() === true;

  return (
    <motion.div
      className="relative flex flex-col items-center text-center"
      initial={{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{
        duration: reduce ? 0 : 0.5,
        delay: reduce ? 0 : index * 0.15,
        ease: EASE,
      }}
    >
      {connectToNext && <Connector index={index} reduce={reduce} />}

      <div className="relative z-10 flex size-12 items-center justify-center rounded-full bg-background font-mono text-sm font-semibold text-primary shadow-[0_6px_16px_-6px_rgba(0,0,0,0.2)] ring-1 ring-border">
        {label}
      </div>

      <h3 className="mt-6 text-xl font-medium tracking-tight text-foreground">
        {title}
      </h3>
      <Text
        variant="sm"
        className="mt-2 max-w-xs font-normal leading-relaxed text-muted-foreground dark:text-muted-foreground"
      >
        {description}
      </Text>
      {action && <div className="mt-auto w-full pt-6">{action}</div>}
    </motion.div>
  );
}

const CONNECTOR_HEIGHT = 56; // from 2rem above the step to the number circle's centre
const CONNECTOR_RADIUS = 28;

/** Rounded bracket from this step's number to the next step's, desktop only. */
function Connector({ index, reduce }: { index: number; reduce: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  // Build the path in real pixels so the corners stay circular at any width
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const h = CONNECTOR_HEIGHT;
  const r = CONNECTOR_RADIUS;
  const d =
    width > 0
      ? `M 1 ${h} L 1 ${r + 1} A ${r} ${r} 0 0 1 ${r + 1} 1 L ${width - r - 1} 1 A ${r} ${r} 0 0 1 ${width - 1} ${r + 1} L ${width - 1} ${h}`
      : "";

  return (
    <div
      ref={ref}
      aria-hidden
      // Spans to the next column's centre: our half + the 1.5rem gap + its half
      className="pointer-events-none absolute -top-8 left-1/2 hidden h-14 w-[calc(100%+1.5rem)] md:block"
    >
      {d && (
        <svg
          width={width}
          height={h}
          viewBox={`0 0 ${width} ${h}`}
          fill="none"
          className="overflow-visible"
        >
          <path d={d} stroke="var(--border)" strokeWidth={1} />
          {/* Same travelling pulse as the logo section's connectors */}
          {!reduce && (
            <motion.path
              d={d}
              pathLength={1}
              stroke="var(--primary)"
              strokeWidth={2}
              strokeLinecap="round"
              strokeDasharray="0.15 1"
              initial={{ strokeDashoffset: 0.15 }}
              animate={{ strokeDashoffset: -1 }}
              transition={{
                duration: 2.4,
                ease: "easeInOut",
                repeat: Infinity,
                repeatDelay: 1.2,
                delay: index * 1.2,
              }}
            />
          )}
        </svg>
      )}
    </div>
  );
}
