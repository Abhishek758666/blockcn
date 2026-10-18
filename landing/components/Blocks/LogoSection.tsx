"use client";

import { StackLogo } from "@/components/Blocks/stack-logos";
import { Logo } from "@/components/Blocks/logo";
import { motion, useReducedMotion } from "motion/react";
import type { CSSProperties } from "react";
import Text from "../ui/text";

// The libraries blockcn's editor is actually built on, placed on a 1000×400 canvas
// around the blockcn hub at (500, 200).
const HUB = { x: 500, y: 200 };

const nodes = [
  { name: "Tiptap", x: 300, y: 80 },
  { name: "ProseMirror", x: 190, y: 200 },
  { name: "React", x: 300, y: 320 },
  { name: "shadcn/ui", x: 700, y: 80 },
  { name: "Yjs", x: 810, y: 200 },
  { name: "Hocuspocus", x: 700, y: 320 },
];

/** Straight run out of the tile, then an S-bend into the hub. */
function connectorPath({ x, y }: { x: number; y: number }) {
  if (y === HUB.y) return `M ${x} ${y} L ${HUB.x} ${HUB.y}`;
  const midX = (x + HUB.x) / 2;
  return `M ${x} ${y} C ${midX} ${y}, ${midX} ${HUB.y}, ${HUB.x} ${HUB.y}`;
}

/** Faded line from the canvas edge into the tile, like the integration continues off-screen. */
function leadPath({ x, y }: { x: number; y: number }) {
  return x < HUB.x ? `M 0 ${y} L ${x} ${y}` : `M 1000 ${y} L ${x} ${y}`;
}

function StackTile({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className={
          size === "sm"
            ? "flex size-12 items-center justify-center rounded-xl border bg-background text-foreground shadow-sm"
            : "flex size-16 items-center justify-center rounded-2xl border bg-background text-foreground shadow-[0_8px_24px_-12px_rgba(0,0,0,0.25)]"
        }
      >
        {name === "Hocuspocus" ? (
          // No published mark for Hocuspocus; use a lettermark so the tile isn't empty
          <span className="text-xl font-semibold tracking-tight">H</span>
        ) : (
          <StackLogo name={name} className={size === "sm" ? "size-5" : "size-7"} />
        )}
      </div>
      <span className="text-xs font-medium whitespace-nowrap text-muted-foreground">
        {name}
      </span>
    </div>
  );
}

function Hub({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <div
      className={
        size === "sm"
          ? "rounded-[28px] bg-primary/10 p-2.5"
          : "rounded-[36px] bg-primary/10 p-4"
      }
    >
      <div
        className={
          size === "sm"
            ? "flex size-20 items-center justify-center rounded-[20px] bg-primary shadow-lg shadow-primary/30"
            : "flex size-32 items-center justify-center rounded-[28px] bg-primary shadow-[0_24px_48px_-12px] shadow-primary/40"
        }
      >
        {/* The logo is drawn in var(--primary); repaint only the logo white so the tile stays blue */}
        <span
          className="flex"
          style={{ "--primary": "white" } as CSSProperties}
        >
          <Logo
            width={size === "sm" ? 44 : 64}
            height={size === "sm" ? 18 : 26}
            aria-label="blockcn"
            role="img"
          />
        </span>
      </div>
    </div>
  );
}

export function LogoSection() {
  const reduceMotion = useReducedMotion() === true;

  return (
    <section className="relative border-x w-full scroll-mt-24 -mt-6">
      <div className="pb-16">
        <Text variant="base" className="py-10 text-center">
          Built on tools you already trust
        </Text>

        {/* Desktop: hub-and-spoke diagram */}
        <div className="relative mx-auto hidden aspect-[5/2] w-full max-w-5xl md:block">
          <svg
            viewBox="0 0 1000 400"
            className="absolute inset-0 size-full"
            fill="none"
            aria-hidden
          >
            <defs>
              <linearGradient id="lead-left" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="var(--border)" stopOpacity="0" />
                <stop offset="1" stopColor="var(--border)" />
              </linearGradient>
              <linearGradient id="lead-right" x1="1" x2="0" y1="0" y2="0">
                <stop offset="0" stopColor="var(--border)" stopOpacity="0" />
                <stop offset="1" stopColor="var(--border)" />
              </linearGradient>
            </defs>

            {nodes.map((node) => (
              <path
                key={`lead-${node.name}`}
                d={leadPath(node)}
                stroke={`url(#lead-${node.x < HUB.x ? "left" : "right"})`}
                strokeWidth={2}
              />
            ))}

            {nodes.map((node, index) => {
              const d = connectorPath(node);
              return (
                <g key={`connector-${node.name}`}>
                  <path d={d} stroke="var(--border)" strokeWidth={2} />
                  {/* A short pulse travelling into the hub */}
                  {!reduceMotion && (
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
                        delay: index * 0.4,
                      }}
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {nodes.map((node) => (
            <div
              key={node.name}
              className="absolute -translate-x-1/2 -translate-y-8"
              style={{ left: `${node.x / 10}%`, top: `${node.y / 4}%` }}
            >
              <StackTile name={node.name} />
            </div>
          ))}

          <div
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${HUB.x / 10}%`, top: `${HUB.y / 4}%` }}
          >
            <Hub />
          </div>
        </div>

        {/* Mobile: hub above a grid of tiles */}
        <div className="flex flex-col items-center gap-10 px-6 md:hidden">
          <Hub size="sm" />
          <div className="grid grid-cols-3 gap-x-6 gap-y-6">
            {nodes.map((node) => (
              <StackTile key={node.name} name={node.name} size="sm" />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
