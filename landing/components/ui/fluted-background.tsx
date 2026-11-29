"use client";

import { cn } from "@/lib/utils";
import { motion, useReducedMotion } from "motion/react";

const STRIPE_COUNT = 24;

// Hides a dome at the top centre so the blue's top edge dips in the middle (concave)
const CONCAVE_MASK =
  "radial-gradient(ellipse 90% 70% at 50% 0%, transparent 60%, black 100%)";

// Mirror of CONCAVE_MASK: blue hangs from the top and its bottom edge lifts in the middle
const HANGING_MASK =
  "radial-gradient(ellipse 90% 70% at 50% 100%, transparent 60%, black 100%)";

interface FlutedBackgroundProps {
  /**
   * "concave": blue rises from the bottom under a white top.
   * "hanging": blue hangs from the top above a white bottom.
   * "solid": blue fills the whole area.
   */
  variant?: "concave" | "hanging" | "solid";
  /** Stripes stretch and settle in a staggered wave. */
  animated?: boolean;
  /** "inward": both edges move first, closing in on the middle. "left": the wave travels right to left. */
  wave?: "inward" | "left";
  className?: string;
}

/** Primary-blue background seen through vertical fluted-glass stripes. */
export function FlutedBackground({
  variant = "concave",
  animated = false,
  wave = "inward",
  className,
}: FlutedBackgroundProps) {
  const reduceMotion = useReducedMotion() === true;
  const shouldAnimate = animated && !reduceMotion;
  const mask =
    variant === "concave"
      ? CONCAVE_MASK
      : variant === "hanging"
        ? HANGING_MASK
        : undefined;

  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 z-0 isolate overflow-hidden bg-white dark:bg-black",
        className,
      )}
    >
      <div className="absolute inset-0 flex">
        {Array.from({ length: STRIPE_COUNT }, (_, i) => (
          <div key={i} className="relative h-full flex-1 overflow-hidden">
            {/* Full-width blue layer shifted under this stripe, so the shape stays continuous across stripes */}
            <motion.div
              className={cn(
                "absolute inset-y-0 dark:opacity-80",
                variant === "hanging" ? "origin-top" : "origin-bottom",
              )}
              animate={
                shouldAnimate ? { scaleY: [1, 1.1, 0.95, 1] } : undefined
              }
              transition={{
                duration: 10,
                ease: "easeInOut",
                repeat: Infinity,
                delay:
                  (wave === "left"
                    ? STRIPE_COUNT - 1 - i
                    : Math.min(i, STRIPE_COUNT - 1 - i)) * 0.15,
              }}
              style={{
                width: `${STRIPE_COUNT * 100}%`,
                left: `${-i * 100}%`,
                backgroundColor: "var(--primary)",
                backgroundImage: mask
                  ? undefined
                  : "radial-gradient(ellipse 80% 60% at 50% 0%, color-mix(in oklab, white 18%, transparent), transparent)",
                maskImage: mask,
                WebkitMaskImage: mask,
              }}
            />
            <div
              className="absolute inset-0 mix-blend-overlay"
              style={{
                backgroundImage:
                  "linear-gradient(to right, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 50%, rgba(0,0,0,0.18) 100%)",
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
