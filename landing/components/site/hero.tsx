"use client"

import * as React from "react"
import { BorderBeam } from "border-beam"
import { ArrowRight, ChevronRight } from "lucide-react"
import { motion, useScroll, useSpring, useTransform, useReducedMotion } from "motion/react"

import { Button } from "@/components/site/button"
import { hero } from "@/lib/content"
import { AppMockup } from "./app-mockup"
import { GlowBackdrop } from "./glow-backdrop"

const ease = [0.22, 1, 0.36, 1] as const

const NOTCH_INVERT = 24
const NOTCH_BOTTOM = 28
const NOTCH_GAP_X = 10
const NOTCH_GAP_Y = 14
/** Where the solid whitish overlay ends, just below the editor's top edge. */
const OVERLAY_PAST_EDITOR = 16
/** Soft blur below the whitish overlay. */
const WASH_FADE = 148

function rise(delay: number) {
  return {
    initial: { opacity: 0, y: 18, filter: "blur(5px)" },
    animate: { opacity: 1, y: 0, filter: "blur(0px)" },
    transition: { duration: 0.9, delay, ease },
  }
}

/** Rounded hero plate with a top-center notch the floating nav sits in. */
function heroNotchPath(
  w: number,
  h: number,
  radius: number,
  cutWidth: number,
  depth: number,
) {
  const r = Math.min(radius, w / 2, h / 2)
  const invert = NOTCH_INVERT
  const bottom = NOTCH_BOTTOM
  const left = (w - cutWidth) / 2
  const right = (w + cutWidth) / 2

  return [
    `M ${r} 0`,
    `L ${left - invert} 0`,
    `A ${invert} ${invert} 0 0 1 ${left} ${invert}`,
    `L ${left} ${depth - bottom}`,
    `A ${bottom} ${bottom} 0 0 0 ${left + bottom} ${depth}`,
    `L ${right - bottom} ${depth}`,
    `A ${bottom} ${bottom} 0 0 0 ${right} ${depth - bottom}`,
    `L ${right} ${invert}`,
    `A ${invert} ${invert} 0 0 1 ${right + invert} 0`,
    `L ${w - r} 0`,
    `A ${r} ${r} 0 0 1 ${w} ${r}`,
    `L ${w} ${h - r}`,
    `A ${r} ${r} 0 0 1 ${w - r} ${h}`,
    `L ${r} ${h}`,
    `A ${r} ${r} 0 0 1 0 ${h - r}`,
    `L 0 ${r}`,
    `A ${r} ${r} 0 0 1 ${r} 0`,
    "Z",
  ].join(" ")
}

function notchMaskUrl(w: number, h: number, radius: number, cutWidth: number, depth: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path fill="#fff" d="${heroNotchPath(w, h, radius, cutWidth, depth)}"/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

/** Vertical shift from ancestor transforms, so the notch ignores the nav entrance. */
function ancestorShiftY(el: HTMLElement) {
  let y = 0
  let node: HTMLElement | null = el.parentElement
  while (node) {
    const transform = getComputedStyle(node).transform
    if (transform && transform !== "none") y += new DOMMatrixReadOnly(transform).m42
    node = node.parentElement
  }
  return y
}

function useHeroNotchMask(ref: React.RefObject<HTMLDivElement | null>) {
  const [mask, setMask] = React.useState<string | null>(null)

  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return

    let frame = 0
    let tries = 0

    const update = () => {
      const heroBox = el.getBoundingClientRect()
      const nav = document.querySelector<HTMLElement>('nav[aria-label="Main"]')
      const w = Math.round(heroBox.width)
      const h = Math.round(heroBox.height)
      const radius = window.matchMedia("(max-width: 767px)").matches ? 25.5 : 38.5

      if (!nav || w < 2 || h < 2) {
        setMask(null)
        if (!nav && tries < 30) {
          tries += 1
          frame = requestAnimationFrame(update)
        }
        return
      }

      const navBox = nav.getBoundingClientRect()
      const navBottom = navBox.bottom - ancestorShiftY(nav)
      const cutWidth = Math.round(navBox.width + NOTCH_GAP_X * 2)
      // Hero top is viewport-relative, so add scroll. The nav is fixed and stays put.
      // Without this, a zoom or resize while the page is scrolled makes the notch too deep.
      const heroTop = heroBox.top + window.scrollY
      const depth = Math.round(navBottom - heroTop + NOTCH_GAP_Y)
      const sideRoom = (w - cutWidth) / 2
      const fits = sideRoom >= NOTCH_INVERT + 8 && depth > NOTCH_INVERT + NOTCH_BOTTOM && cutWidth > 40

      setMask(fits ? notchMaskUrl(w, h, radius, cutWidth, depth) : null)
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    const nav = document.querySelector('nav[aria-label="Main"]')
    if (nav) {
      observer.observe(nav)
      const header = nav.closest("header")
      if (header) observer.observe(header)
    }
    window.addEventListener("resize", update)
    window.visualViewport?.addEventListener("resize", update)
    void document.fonts?.ready.then(update)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener("resize", update)
      window.visualViewport?.removeEventListener("resize", update)
    }
  }, [ref])

  return mask
}

/** Layout offset of `el` inside `root`, ignoring transforms such as the editor parallax. */
function offsetTopWithin(el: HTMLElement, root: HTMLElement) {
  let top = 0
  let node: HTMLElement | null = el
  while (node && node !== root) {
    top += node.offsetTop
    node = node.offsetParent as HTMLElement | null
  }
  return node === root ? top : null
}

/** Whitish overlay runs from the top of the hero to just below the editor. */
function useHeroWashEnd(
  heroRef: React.RefObject<HTMLDivElement | null>,
  editorRef: React.RefObject<HTMLDivElement | null>,
) {
  const [washTo, setWashTo] = React.useState<number | undefined>(undefined)

  React.useLayoutEffect(() => {
    const hero = heroRef.current
    const editor = editorRef.current
    if (!hero || !editor) return

    const update = () => {
      const top = offsetTopWithin(editor, hero)
      if (top == null) return
      setWashTo(Math.round(top + OVERLAY_PAST_EDITOR + WASH_FADE))
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(hero)
    observer.observe(editor)
    window.addEventListener("resize", update)
    void document.fonts?.ready.then(update)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", update)
    }
  }, [heroRef, editorRef])

  return washTo
}

export function Hero() {
  const ref = React.useRef<HTMLDivElement>(null)
  const editorRef = React.useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] })
  const raw = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -36])
  const y = useSpring(raw, { stiffness: 120, damping: 24, mass: 0.4 })
  const notchMask = useHeroNotchMask(ref)
  const washTo = useHeroWashEnd(ref, editorRef)

  return (
    <section id="top" className="px-[12px] pt-[22px]">
      <div
        ref={ref}
        className="max-w-[1800px] mx-auto relative isolate overflow-hidden rounded-[38.5px] bg-surface max-md:rounded-[25.5px]"
        style={
          notchMask
            ? {
                borderRadius: 0,
                maskImage: notchMask,
                WebkitMaskImage: notchMask,
                maskSize: "100% 100%",
                WebkitMaskSize: "100% 100%",
                maskRepeat: "no-repeat",
                WebkitMaskRepeat: "no-repeat",
              }
            : undefined
        }
      >
        <GlowBackdrop from={28} washTo={washTo} washFade={WASH_FADE} />

        <div className="relative z-10 flex flex-col items-center px-[19px] pt-[157.5px] text-center max-md:pt-[120px]">
          <motion.div {...rise(0.05)} className="inline-flex">
            <BorderBeam
              size="sm"
              colorVariant="colorful"
              strength={1}
              brightness={1.8}
              theme="dark"
              active={!reduce}
              borderRadius={16}
              className="inline-flex rounded-full"
            >
              <a
                href="#features"
                className="group inline-flex h-[32px] items-center gap-[8px] rounded-full bg-[#232321] py-[3px] pr-[11px] pl-[5px] text-[13px] font-medium tracking-[-0.005em] text-[#f2f1ef] shadow-[0_1px_2px_rgb(0_0_0/0.05),0_4px_14px_-3px_rgb(0_0_0/0.08)] ring-1 ring-white/[0.06] transition-shadow hover:shadow-[0_1px_2px_rgb(0_0_0/0.06),0_8px_20px_-5px_rgb(0_0_0/0.14)]"
              >
                <span className="rounded-full bg-[color-mix(in_srgb,var(--brand)_22%,#182336)] px-[8px] py-[2.5px] text-[12px] text-[var(--brand-glow)]">{hero.badge.tag}</span>
                {hero.badge.text}
                <ChevronRight className="size-[12px] text-[#9c9b98] transition-transform duration-300 group-hover:translate-x-0.5" />
              </a>
            </BorderBeam>
          </motion.div>

          <motion.h1
            {...rise(0.15)}
            className="mt-[29px] font-display text-[72px] leading-[1.02] font-medium tracking-[-0.04em] text-foreground max-lg:text-[56px] max-md:text-[40px]"
          >
            {hero.title.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </motion.h1>

          <motion.p
            {...rise(0.27)}
            className="mt-[24px] max-w-[656px] text-[20px] leading-[30px] font-normal tracking-normal text-muted-foreground max-md:text-[17px] max-md:leading-[26px]"
          >
            {hero.subtitle.map((line) => (
              <span key={line} className="block max-md:inline">
                {line}{" "}
              </span>
            ))}
          </motion.p>

          <motion.div {...rise(0.38)} className="mt-[33.5px] flex flex-wrap items-center justify-center gap-[12px]">
            <Button asChild variant="brand" size="pill" className="group h-[46.5px] px-[26px]">
              <a href={hero.ctaHref} target="_blank" rel="noopener noreferrer">
                {hero.cta}
                <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
              </a>
            </Button>
            <Button asChild variant="subtle" size="pill" className="h-[46.5px] px-[24px]">
              <a href={hero.docsHref} target="_blank" rel="noopener noreferrer">
                {hero.docs}
              </a>
            </Button>
          </motion.div>
        </div>

        <motion.div
          ref={editorRef}
          style={{ y }}
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.1, delay: 0.45, ease }}
          className="relative z-10 mx-auto mt-[52px] w-[1246px] max-w-[calc(100%-38.5px)] px-0 pb-8 max-lg:mt-10 max-md:mt-8 max-md:pb-5"
        >
          <AppMockup />
        </motion.div>
      </div>
    </section>
  )
}
