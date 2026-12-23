"use client"

import * as React from "react"
import { animate, useInView, useReducedMotion } from "motion/react"

import { stats } from "@/lib/content"
import { Reveal } from "./reveal"

function format(v: number, kind: string) {
  if (kind === "dec1") return v.toFixed(1)
  if (kind === "dec2") return v.toFixed(2)
  return Math.round(v).toLocaleString("en-US")
}

function CountUp({ value, kind, suffix }: { value: number; kind: string; suffix: string }) {
  const ref = React.useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" })
  const reduce = useReducedMotion()
  const [display, setDisplay] = React.useState(format(value, kind))

  React.useEffect(() => {
    if (!inView || reduce) return
    const from = 0
    const controls = animate(from, value, {
      duration: 1.6,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setDisplay(format(v, kind)),
    })
    return () => controls.stop()
  }, [inView, reduce, value, kind])

  return (
    <span ref={ref}>
      {display}
      {suffix}
    </span>
  )
}

export function Stats() {
  return (
    <section aria-label="Results" className="container-xl pt-[128px]">
      <Reveal className="grid gap-[45px] rounded-[32px] bg-ink px-[57px] pt-[62.5px] pb-[64px] text-ink-foreground max-md:px-[25.5px] max-md:py-[38.5px] xl:grid-cols-[45%_1fr] xl:gap-0">
        <div>
          <h2 className="font-display text-[52px] leading-[55.12px] font-medium tracking-[-1.82px] max-md:text-[36px] max-md:leading-[1.06]">
            {stats.title.map((l) => (
              <span key={l} className="block">
                {l}
              </span>
            ))}
          </h2>
          <p className="mt-[29px] max-w-[392px] text-[16.5px] leading-[28px] text-[#a9a9a6]">{stats.body}</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-[45px] gap-y-[45px] max-md:gap-x-[19px] max-md:gap-y-[32px]">
          {stats.items.map((s) => (
            <div key={s.label}>
              <dt className="sr-only">{s.label}</dt>
              <dd className="headline text-[61.5px] leading-[1] max-lg:text-[48px] max-md:text-[30.5px]">
                <CountUp value={s.value} kind={s.format} suffix={s.suffix} />
              </dd>
              <dd className="mt-[19px] max-w-[232px] text-[15px] leading-[21px] text-[#a9a9a6]">{s.label}</dd>
            </div>
          ))}
        </dl>
      </Reveal>
    </section>
  )
}
