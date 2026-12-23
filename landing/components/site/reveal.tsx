"use client"

import * as React from "react"
import { motion, useReducedMotion, type HTMLMotionProps } from "motion/react"

/** Fade + lift + un-blur the first time an element scrolls into view. */
export function Reveal({
  delay = 0,
  y = 22,
  children,
  ...props
}: HTMLMotionProps<"div"> & { delay?: number; y?: number }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y, filter: "blur(5px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "0px 0px -6% 0px" }}
      transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}
      {...props}
    >
      {children}
    </motion.div>
  )
}

export function SectionHeading({
  title,
  subtitle,
  className,
  subtitleClassName,
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  className?: string
  subtitleClassName?: string
}) {
  return (
    <Reveal className={className ?? "mx-auto max-w-[720px] text-center"}>
      <h2 className="font-display text-[52px] leading-[55.12px] font-medium tracking-[-1.82px] text-foreground max-lg:text-[44px] max-lg:leading-[1.06] max-md:text-[34px]">
        {title}
      </h2>
      {subtitle ? (
        <p
          className={
            subtitleClassName ??
            "mx-auto mt-[21px] max-w-[560px] text-[20px] leading-[30px] font-normal tracking-normal text-muted-foreground max-md:text-[17px] max-md:leading-[26px]"
          }
        >
          {subtitle}
        </p>
      ) : null}
    </Reveal>
  )
}
