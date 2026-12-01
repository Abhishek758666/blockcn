"use client";

import { cn } from "@/lib/utils";
import {
  Check,
  Code2,
  FileText,
  Heading1,
  ImageIcon,
  Languages,
  LayoutGrid,
  ListTodo,
  type LucideIcon,
  Slash,
  Sparkles,
  Table2,
  Users,
  Wand2,
  X,
  AlignLeft,
  Share2,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
} from "motion/react";
import {
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  AskAIDemo,
  CollabDemo,
  ExportDemo,
  MediaDemo,
  SlashDemo,
} from "./feature-demos";
import { Logo } from "./logo";
import Text from "../ui/text";

const EASE = [0.22, 1, 0.36, 1] as const;

const features: {
  title: string;
  description: string;
  // icon: LucideIcon;
  visual: ReactNode;
  /** Replays how the editor does it. Plays on hover, or in view on touch. */
  demo: ReactNode;
  /** Wide cards fill half the row on desktop; the rest share a row in thirds. */
  wide?: boolean;
}[] = [
  {
    title: "Live collaboration",
    description:
      "Edit together with live cursors, names, and presence. Self-host it, or point it at the cloud.",
    // icon: Users,
    visual: <CollabVisual />,
    demo: <CollabDemo />,
    wide: true,
  },
  {
    title: "Ask AI",
    description:
      "Rewrite, summarize, or translate in the page. Bring your own model, then accept or reject the result.",
    // icon: Sparkles,
    visual: <AskAIVisual />,
    demo: <AskAIDemo />,
    wide: true,
  },
  {
    title: "Slash commands",
    description: "Type / to insert a block, then drag the handle to reorder it.",
    // icon: Slash,
    visual: <SlashVisual />,
    demo: <SlashDemo />,
  },
  {
    title: "Media and tables",
    description:
      "Images, real tables, and whiteboards live in the page with the rest of the document.",
    // icon: Table2,
    visual: <MediaVisual />,
    demo: <MediaDemo />,
  },
  {
    title: "HTML and Markdown export",
    description:
      "Turn any page into clean HTML or Markdown for your API, CMS, or repo.",
    // icon: Share2,
    visual: <ExportVisual />,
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

        <div className="grid grid-cols-1 gap-0 md:grid-cols-6">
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
  // icon: Icon,
  visual,
  demo,
  wide,
  index,
}: (typeof features)[number] & { index: number }) {
  const reduce = useReducedMotion() === true;
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.6 });
  const canHover = useCanHover();
  const [hovered, setHovered] = useState(false);
  const playing = canHover ? hovered : inView;

  return (
    <motion.div
      ref={ref}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      // Same glass bezel as the hero editor
      className={cn(
        "rounded-none",
        wide ? "md:col-span-3" : "md:col-span-2",
      )}
      initial={{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{
        duration: reduce ? 0 : 0.5,
        delay: reduce ? 0 : index * 0.08,
        ease: EASE,
      }}
    >
      <div className={cn("flex h-full flex-col overflow-hidden rounded-none border-1", (index  === 0 || index ===2) && "border-l-0", (index  === 1 || index ===4) && "border-r-0")}>
        <div className="px-7 pt-7">
          <h3 className="text-lg font-medium tracking-tight text-foreground">
            {title}
          </h3>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
        <div
          aria-hidden
          className={cn(
            "relative flex flex-1 px-7 pt-8",
            wide ? "min-h-72 pb-0" : "min-h-72 pb-7",
          )}
        >
          {/* Illustration at rest; the live demo replaces it while playing */}
          <motion.div
            className="flex w-full items-end justify-center"
            animate={{
              opacity: playing ? 0 : 1,
              scale: playing && !reduce ? 0.96 : 1,
            }}
            transition={{ duration: 0.25, ease: EASE }}
          >
            {visual}
          </motion.div>
          <AnimatePresence>
            {playing && (
              <motion.div
                key="demo"
                className={cn(
                  "absolute inset-0 flex items-end justify-center px-7 pt-6",
                  wide ? "pb-0" : "pb-7",
                )}
                initial={{ opacity: 0, y: reduce ? 0 : 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: reduce ? 0 : 12 }}
                transition={{ duration: 0.3, ease: EASE }}
              >
                {demo}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}

/** Small primary disc with the blockcn mark, used as the hub in the visuals. */
function BrandDisc({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-full p-2", className)}>
      <div className="flex size-16 items-center justify-center rounded-full bg-white shadow-lg shadow-primary/40">
        {/* The logo is drawn in var(--primary); repaint only the logo white */}
        <span className="flex" style={{ "--primary": "white" } as CSSProperties}>
          <Logo size={28} aria-hidden />
        </span>
      </div>
    </div>
  );
}

function CollabVisual() {
  // Positions on a 400×200 canvas, arcs centred on (200, 200)
  const people = [
    { initial: "L", color: "bg-sky-500", x: 44, y: 110 },
    { initial: "M", color: "bg-indigo-500", x: 290, y: 44 },
    { initial: "K", color: "bg-emerald-500", x: 372, y: 150 },
    { initial: "R", color: "bg-rose-500", x: 130, y: 100 },
    { initial: "S", color: "bg-amber-500", x: 300, y: 125 },
  ];

  return (
    <div className="relative aspect-[2/1] w-full max-w-md">
      <svg
        viewBox="0 0 400 200"
        className="absolute inset-0 size-full"
        fill="none"
        aria-hidden
      >
        <path
          d="M 20 200 A 180 180 0 0 1 380 200"
          stroke="var(--border)"
          strokeWidth={2}
        />
        <path
          d="M 80 200 A 120 120 0 0 1 320 200"
          stroke="var(--border)"
          strokeWidth={2}
        />
        {/* Highlighted stretches of each arc */}
        <path
          d="M 20 200 A 180 180 0 0 1 380 200"
          pathLength={1}
          strokeDasharray="0.18 0.32 0.14 1"
          strokeDashoffset={-0.22}
          stroke="var(--primary)"
          strokeOpacity={0.6}
          strokeWidth={3}
          strokeLinecap="round"
        />
        <path
          d="M 80 200 A 120 120 0 0 1 320 200"
          pathLength={1}
          strokeDasharray="0.16 0.4 0.12 1"
          strokeDashoffset={-0.12}
          stroke="var(--primary)"
          strokeOpacity={0.6}
          strokeWidth={3}
          strokeLinecap="round"
        />
      </svg>

      {people.map((person) => (
        <div
          key={person.initial}
          className={cn(
            "absolute flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs font-medium text-white shadow-md ring-4 ring-background",
            person.color,
          )}
          style={{ left: `${person.x / 4}%`, top: `${person.y / 2}%` }}
        >
          {person.initial}
        </div>
      ))}

      {/* A live cursor with its name tag */}
      <div
        className="absolute flex items-start"
        style={{ left: "58%", top: "62%" }}
      >
        <svg viewBox="0 0 16 16" className="size-4 text-indigo-500" aria-hidden>
          <path d="M1 1l5 14 2-6 6-2z" fill="currentColor" />
        </svg>
        <span className="mt-3 rounded-md bg-indigo-500 px-1.5 py-0.5 text-[10px] font-medium text-white">
          Maya
        </span>
      </div>

      <BrandDisc className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/3" />
    </div>
  );
}

function AskAIVisual() {
  return (
    <div className="relative h-60 w-full max-w-md">
      {/* The page being edited */}
      <div className="absolute top-0 bottom-0 left-0 w-[78%] rounded-t-xl border border-b-0 bg-background p-5 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-medium">
          <AlignLeft className="size-4 text-muted-foreground" />
          Launch notes
        </div>
        <div className="mt-4 space-y-2.5">
          <div className="h-2 w-full rounded-full bg-muted" />
          <div className="h-2 w-11/12 rounded-full bg-muted" />
          {/* The selection the AI is working on */}
          <div className="h-2 w-4/5 rounded-full bg-primary/30" />
          <div className="h-2 w-3/5 rounded-full bg-primary/30" />
          <div className="h-2 w-5/6 rounded-full bg-muted" />
          <div className="h-2 w-2/3 rounded-full bg-muted" />
        </div>
      </div>

      {/* Floating Ask AI menu */}
      <div className="absolute top-14 right-0 w-52 rounded-xl border bg-background p-1.5 shadow-[0_16px_40px_-16px_rgba(0,0,0,0.35)]">
        <div className="flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium text-primary">
          <Sparkles className="size-3.5" />
          Ask AI
        </div>
        {[
          { icon: Wand2, label: "Improve writing", active: true },
          { icon: AlignLeft, label: "Summarize" },
          { icon: Languages, label: "Translate" },
        ].map((item) => (
          <div
            key={item.label}
            className={cn(
              "flex items-center gap-2 rounded-md px-2 py-1.5 text-xs",
              item.active
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground",
            )}
          >
            <item.icon className="size-3.5 shrink-0" />
            {item.label}
          </div>
        ))}
        <div className="mt-1.5 flex gap-1.5 border-t px-1 pt-2 pb-0.5">
          <span className="flex flex-1 items-center justify-center gap-1 rounded-md bg-primary py-1 text-[11px] font-medium text-primary-foreground">
            <Check className="size-3" /> Accept
          </span>
          <span className="flex flex-1 items-center justify-center gap-1 rounded-md border py-1 text-[11px] font-medium text-muted-foreground">
            <X className="size-3" /> Reject
          </span>
        </div>
      </div>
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
      <div className="relative h-24 overflow-hidden rounded-xl border bg-primary/10 shadow-sm">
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

function ExportVisual() {
  return (
    <div className="relative flex h-40 w-full max-w-sm items-center justify-between">
      <svg
        viewBox="0 0 320 160"
        className="absolute inset-0 size-full"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden
      >
        <path d="M 0 30 Q 160 -10 320 30" stroke="var(--border)" strokeWidth={2} />
        <path d="M 0 130 Q 160 170 320 130" stroke="var(--border)" strokeWidth={2} />
        <path
          d="M 50 80 L 270 80"
          stroke="var(--primary)"
          strokeOpacity={0.35}
          strokeWidth={2}
          strokeDasharray="4 6"
        />
      </svg>

      <ExportChip icon={FileText} label=".md" />
      <BrandDisc className="relative" />
      <ExportChip icon={Code2} label=".html" />
    </div>
  );
}

function ExportChip({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <div className="relative flex flex-col items-center gap-1.5">
      <div className="flex size-12 items-center justify-center rounded-full bg-background shadow-[0_6px_16px_-6px_rgba(0,0,0,0.2)] ring-1 ring-border">
        <Icon className="size-5 text-primary" />
      </div>
      <span className="font-mono text-[11px] text-muted-foreground">{label}</span>
    </div>
  );
}
