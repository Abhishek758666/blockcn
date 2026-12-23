"use client"

import { useInView, useReducedMotion } from "motion/react"
import { useRef, useState, useSyncExternalStore, type ReactNode } from "react"

import {
  AskAIDemo,
  CollabDemo,
  DemoPlayback,
  ExportDemo,
  MediaDemo,
  SlashDemo,
} from "@/components/Blocks/feature-demos"
import { features } from "@/lib/content"
import { cn } from "@/lib/utils"
import { Reveal, SectionHeading } from "./reveal"

const HOVER_QUERY = "(hover: hover) and (pointer: fine)"

/** True on devices with a real hover; touch screens play the demos in view. */
function useCanHover() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(HOVER_QUERY)
      query.addEventListener("change", onChange)
      return () => query.removeEventListener("change", onChange)
    },
    () => window.matchMedia(HOVER_QUERY).matches,
    () => true,
  )
}

function FeatureCard({
  title,
  body,
  demo,
  className,
  delay = 0,
}: {
  title: string
  body: string
  demo: ReactNode
  className?: string
  delay?: number
}) {
  const reduce = useReducedMotion() === true
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { amount: 0.6 })
  const canHover = useCanHover()
  const [hovered, setHovered] = useState(false)
  const [rest, setRest] = useState(0)
  const playing = canHover ? hovered : inView

  return (
    <Reveal
      delay={delay}
      className={cn(
        "group/card flex min-w-0 flex-col rounded-[32px] bg-card px-[32px] pb-[32px] transition-shadow duration-500 max-md:rounded-[22.5px] max-md:px-[16px] max-md:pb-[25.5px]",
        className,
      )}
    >
      <div
        ref={ref}
        aria-hidden
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") setHovered(true)
        }}
        onPointerLeave={() => {
          if (!hovered) return
          setHovered(false)
          // Remount so the reset to frame 0 fades in instead of jumping
          setRest((count) => count + 1)
        }}
        className="brand-primary relative flex items-end overflow-hidden pt-[24px] md:h-[318.5px]"
      >
        <div
          key={rest}
          className={cn("w-full", rest > 0 && !reduce && "animate-in fade-in duration-300")}
        >
          <DemoPlayback value={playing}>{demo}</DemoPlayback>
        </div>
      </div>
      <h3 className="mt-[11px] font-display text-[20px] leading-[24px] font-medium tracking-[-0.02em] text-foreground">
        {title}
      </h3>
      <p className="mt-[9px] text-[14.5px] leading-[25px] text-muted-foreground">{body}</p>
    </Reveal>
  )
}

export function Features() {
  const c = features.cards
  return (
    <section id="features" className="container-xl pt-[125.5px]">
      <SectionHeading
        title={
          <>
            <span className="block">{features.title[0]}</span>
            <span className="block">{features.title[1]}</span>
          </>
        }
        subtitle={features.subtitle}
      />

      <div className="mt-[65px] grid gap-[21px] lg:grid-cols-2">
        <FeatureCard title={c.slash.title} body={c.slash.body} demo={<SlashDemo />} />
        <FeatureCard
          title={c.collab.title}
          body={c.collab.body}
          demo={<CollabDemo />}
          delay={0.08}
        />
      </div>

      <div className="mt-[21px] grid gap-[21px] md:grid-cols-2 xl:grid-cols-3">
        <FeatureCard title={c.ai.title} body={c.ai.body} demo={<AskAIDemo />} />
        <FeatureCard
          title={c.media.title}
          body={c.media.body}
          demo={<MediaDemo />}
          delay={0.08}
        />
        <FeatureCard
          title={c.export.title}
          body={c.export.body}
          demo={<ExportDemo />}
          delay={0.16}
        />
      </div>
    </section>
  )
}
