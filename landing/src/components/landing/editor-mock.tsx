"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";

import { GripIcon } from "@/components/landing/icons";

const HEADING = "Meeting notes";
const SLASH_QUERY = "/checklist";
const SLASH_ITEMS = ["Heading", "Checklist", "Image", "Table"];
const CHECKLIST_ITEMS = ["Sync with design", "Ship landing page", "Write changelog"];
const STATIC_LINE = "Ready for review by Friday.";

// Step machine: each entry is [step index, hold duration in ms] driving the
// looping "type / → pick a block → drag to reorder" demo below.
const STEP_DURATIONS = [900, 1100, 700, 550, 1050, 550, 850, 1600];

export function EditorMock() {
  const containerRef = useRef<HTMLDivElement>(null);
  const inView = useInView(containerRef, { amount: 0.4 });
  const reduceMotion = useReducedMotion();

  const [headingChars, setHeadingChars] = useState(reduceMotion ? HEADING.length : 0);
  const [step, setStep] = useState(0);
  const [order, setOrder] = useState<"forward" | "swapped">("forward");
  const [checked, setChecked] = useState(false);
  const [cycleKey, setCycleKey] = useState(0);

  const headingDone = reduceMotion ? true : headingChars >= HEADING.length;

  // Type the heading once on mount.
  useEffect(() => {
    if (reduceMotion || headingChars >= HEADING.length) return;
    const t = window.setTimeout(() => setHeadingChars((c) => c + 1), 55);
    return () => window.clearTimeout(t);
  }, [headingChars, reduceMotion]);

  // Advance the demo step machine while the mock is in view (skipped entirely
  // under reduced motion — the render below falls back to a static frame).
  useEffect(() => {
    if (!inView || reduceMotion) return;

    const duration = STEP_DURATIONS[step];
    const t = window.setTimeout(() => {
      const next = step + 1;
      if (next > 7) {
        setStep(0);
        setOrder("forward");
        setChecked(false);
        setCycleKey((k) => k + 1);
        return;
      }
      setStep(next);
      if (next === 6) setOrder("swapped");
      if (next === 4) setChecked(true);
    }, duration);
    return () => window.clearTimeout(t);
  }, [step, inView, reduceMotion]);

  const effectiveStep = reduceMotion ? 4 : step;
  const effectiveOrder = reduceMotion ? "forward" : order;
  const effectiveChecked = reduceMotion ? true : checked;

  const showQuery = effectiveStep === 1;
  const showMenu = effectiveStep === 1 || effectiveStep === 2;
  const menuTyped = SLASH_QUERY.slice(0, showQuery ? undefined : SLASH_QUERY.length);
  const showChecklist = effectiveStep >= 3;
  const showGrip = effectiveStep >= 5 && effectiveStep < 7;
  const isDragging = effectiveStep === 6;

  const dynamicBlock = (
    <motion.div
      layout
      key="dynamic"
      className="relative rounded-lg px-3 py-2"
      animate={isDragging ? { scale: 1.02, boxShadow: "0 8px 24px -8px rgb(0 0 0 / 0.25)" } : { scale: 1, boxShadow: "0 0 0 rgb(0 0 0 / 0)" }}
      transition={{ layout: { duration: 0.55, ease: [0.16, 1, 0.3, 1] }, default: { duration: 0.3 } }}
    >
      <AnimatePresence initial={false} mode="wait">
        {showGrip && (
          <motion.span
            initial={{ opacity: 0, x: 4 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            className="absolute -left-5 top-2 text-muted-foreground/70"
          >
            <GripIcon className="size-3.5" />
          </motion.span>
        )}
      </AnimatePresence>

      {!showChecklist ? (
        <p className="font-mono text-[13px] text-muted-foreground sm:text-sm">
          {effectiveStep === 0 && (
            <>
              Type <span className="text-brand">/</span> for commands…
              <span className="animate-caret ml-0.5 inline-block w-[1px] bg-foreground/60 align-middle">&nbsp;</span>
            </>
          )}
          {(effectiveStep === 1 || effectiveStep === 2) && (
            <span className="text-foreground">
              {menuTyped}
              <span className="animate-caret ml-0.5 inline-block w-[1px] bg-foreground/60 align-middle">&nbsp;</span>
            </span>
          )}
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {CHECKLIST_ITEMS.map((item, i) => (
            <motion.li
              key={item}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.16, duration: 0.35 }}
              className="flex items-center gap-2 text-[13px] sm:text-sm"
            >
              <span
                className="flex size-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors"
                style={{
                  borderColor: effectiveChecked && i === 0 ? "var(--brand)" : "var(--border)",
                  backgroundColor: effectiveChecked && i === 0 ? "var(--brand)" : "transparent",
                }}
              >
                {effectiveChecked && i === 0 && (
                  <motion.svg
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 400, damping: 18 }}
                    viewBox="0 0 24 24"
                    className="size-2.5 text-brand-foreground"
                  >
                    <path
                      d="m5 12.5 4.5 4.5L19 7.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </motion.svg>
                )}
              </span>
              <span className={effectiveChecked && i === 0 ? "text-muted-foreground line-through" : "text-foreground"}>
                {item}
              </span>
            </motion.li>
          ))}
        </ul>
      )}

      <AnimatePresence>
        {showMenu && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            className="absolute left-0 top-full z-10 mt-1 w-40 overflow-hidden rounded-lg border border-border bg-popover p-1 shadow-lg"
          >
            {SLASH_ITEMS.map((item) => {
              const active = item === "Checklist" && effectiveStep === 2;
              return (
                <div
                  key={item}
                  className="rounded-md px-2 py-1.5 text-xs transition-colors"
                  style={{
                    backgroundColor: active ? "var(--brand)" : "transparent",
                    color: active ? "var(--brand-foreground)" : "var(--popover-foreground)",
                  }}
                >
                  {item}
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );

  const staticBlock = (
    <motion.div layout key="static" transition={{ layout: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } }} className="px-3 py-2">
      <p className="font-mono text-[13px] text-muted-foreground sm:text-sm">{STATIC_LINE}</p>
    </motion.div>
  );

  return (
    <div
      ref={containerRef}
      className="w-full rounded-2xl border border-border bg-card/80 p-5 shadow-xl shadow-black/[0.03] backdrop-blur sm:p-7"
    >
      <div className="mb-4 flex items-center gap-1.5 opacity-60">
        <span className="size-2.5 rounded-full bg-destructive/50" />
        <span className="size-2.5 rounded-full bg-(--brand) opacity-60" />
        <span className="size-2.5 rounded-full bg-muted-foreground/40" />
      </div>

      <h3 className="font-heading mb-4 text-2xl font-medium tracking-tight italic sm:text-3xl">
        {reduceMotion ? HEADING : HEADING.slice(0, headingChars)}
        {!headingDone && !reduceMotion && (
          <span className="animate-caret ml-1 inline-block w-[2px] bg-foreground/60 align-middle">&nbsp;</span>
        )}
      </h3>

      <motion.div layout key={cycleKey} className="flex flex-col gap-1">
        {effectiveOrder === "forward" ? (
          <>
            {dynamicBlock}
            {staticBlock}
          </>
        ) : (
          <>
            {staticBlock}
            {dynamicBlock}
          </>
        )}
      </motion.div>
    </div>
  );
}
