"use client"

import * as React from "react"
import { Check } from "lucide-react"
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react"

import { howItWorks, steps } from "@/lib/content"
import { SectionHeading } from "./reveal"
import { EditorVisual, InitVisual, InstallVisual } from "./step-visuals"

const visuals = [InitVisual, InstallVisual, EditorVisual]

function StepCard({
  index,
  total,
  progress,
}: {
  index: number
  total: number
  progress: MotionValue<number>
}) {
  const reduce = useReducedMotion()
  const step = steps[index]
  const Visual = visuals[index]
  const target = 1 - (total - 1 - index) * 0.055
  const scale = useTransform(progress, [index / total, 1], [1, reduce ? 1 : target])

  return (
    <div className="sticky mb-[24px] last:mb-0" style={{ top: 104 + index * 16 }}>
      <motion.article
        style={{ scale, transformOrigin: "top center" }}
        className="grid overflow-hidden rounded-[32px] bg-card xl:h-[520px] xl:grid-cols-[46%_1fr]"
      >
        <div className="flex flex-col px-[48px] pt-[53px] pb-[51px] max-md:px-[25.5px] max-md:pt-[32px]">
          <span className="grid size-[35px] place-items-center rounded-full bg-panel font-mono text-[11px] text-foreground/80">
            {step.n}
          </span>
          <h3 className="mt-[27px] font-display text-[33.5px] leading-[1.15] font-medium tracking-[-0.03em] max-md:text-[25.5px]">
            {step.title}
          </h3>
          <p className="mt-[14.5px] max-w-[416px] text-[16px] leading-[27px] text-muted-foreground">{step.body}</p>
          <ul className="mt-auto space-y-[10.5px] pt-[32px] text-[15px]">
            {step.points.map((p) => (
              <li key={p} className="flex items-center gap-[13px]">
                <Check className="size-[14.5px] text-brand" strokeWidth={2} />
                {p}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative m-[13px] mt-[13px] ml-0 overflow-hidden rounded-[25.5px] bg-background max-xl:ml-[13px]">
          <div
            aria-hidden
            className="absolute inset-0 opacity-70"
            style={{
              backgroundImage:
                "linear-gradient(to right, color-mix(in oklab, var(--foreground) 5%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--foreground) 5%, transparent) 1px, transparent 1px)",
              backgroundSize: "35px 35px",
              maskImage: "radial-gradient(ellipse 60% 60% at 50% 50%, #000 20%, transparent 75%)",
              WebkitMaskImage: "radial-gradient(ellipse 60% 60% at 50% 50%, #000 20%, transparent 75%)",
            }}
          />
          <div className="relative flex h-full min-h-[448px] items-center justify-center px-[32px] py-[51px]">
            <Visual />
          </div>
        </div>
      </motion.article>
    </div>
  )
}

export function HowItWorks() {
  const ref = React.useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] })

  return (
    <section id="how-it-works" className="container-xl pt-[149px]">
      <SectionHeading
        title={howItWorks.title}
        subtitle={howItWorks.subtitle}
        className="mx-auto max-w-[800px] text-center"
      />
      <div ref={ref} className="relative mt-[64px]">
        {steps.map((_, i) => (
          <StepCard key={i} index={i} total={steps.length} progress={scrollYProgress} />
        ))}
      </div>
    </section>
  )
}
