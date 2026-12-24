"use client"

import * as React from "react"
import { BorderBeam } from "border-beam"
import { ArrowRight, Check, ChevronRight, Copy, Sparkles } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"

import { Button } from "@/components/site/button"
import { hero } from "@/lib/content"
import { installCommand, REGISTRY_CONFIG } from "@/lib/registry"
import { DOCS_URL } from "@/lib/site"
import { AppMockup } from "./app-mockup"
import { GlowBackdrop } from "./glow-backdrop"

const ease = [0.22, 1, 0.36, 1] as const

const NOTCH_INVERT = 24
const NOTCH_BOTTOM = 28
const NOTCH_GAP_X = 10
const NOTCH_GAP_Y = 14
/** Soft fade that finishes where the whitish wash meets the bluish field. */
const WASH_FADE = 400
/** Short edge so the split stays on the editor instead of washing the headline. */
const WASH_EDGE = 720
/** Light and dark glow reach their first visible stop this far through the run below `from`. */
const LIGHT_GLOW_STOP = 0.26
const DARK_GLOW_STOP = 0.38
/** Px below the hero editor top where the whitish wash meets the bluish field. 0 is the editor top; larger values move the split down. */
const BLUE_BELOW_EDITOR = 10

function rise(delay: number) {
  return {
    initial: { opacity: 0, y: 18, filter: "blur(5px)" },
    animate: { opacity: 1, y: 0, filter: "blur(0px)" },
    transition: { duration: 0.9, delay, ease },
  }
}

const command = installCommand("editor")
const agentPrompt = `Install Blockcn in this React project using the setup guide at ${DOCS_URL}.md.

Check the framework, package manager, Tailwind CSS v4, and the @/* alias for src/*. Preserve existing code and configuration. If shadcn isn't initialized, run npx shadcn@latest init using the project's package manager.

Merge this entry into components.json, keeping existing registries:
${REGISTRY_CONFIG}

For a fresh install, run ${command}. If Blockcn already exists, reuse it and preserve local changes.

Render <BlockEditor /> from "@/components/block-editor" on the requested page or a new /editor route. Run the project's type checks and tests, verify that typing / opens the slash menu, and tell me where to try the editor.`

function HeroInstall() {
  const [copied, setCopied] = React.useState<"command" | "prompt" | null>(null)
  const [manual, setManual] = React.useState("")
  const timer = React.useRef(0)
  React.useEffect(() => () => window.clearTimeout(timer.current), [])

  async function copy(kind: "command" | "prompt") {
    const value = kind === "command" ? command : agentPrompt
    window.clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(value)
      setManual("")
      setCopied(kind)
      timer.current = window.setTimeout(() => setCopied(null), 1800)
    } catch {
      setCopied(null)
      setManual(value)
    }
  }

  return (
    <div className="relative z-10 mx-auto mt-7 w-fit max-w-[calc(100%-40px)] rounded-2xl border border-border bg-card/95 p-1.5 text-foreground shadow-sm backdrop-blur-md">
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
        <button
          type="button"
          aria-label="Copy install command"
          title="Copy install command"
          onClick={() => copy("command")}
          className="flex min-w-0 cursor-pointer items-center justify-between gap-4 rounded-xl px-3 py-2.5 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          <code className="text-left text-[12px] tracking-tight [overflow-wrap:anywhere] sm:text-[13px]">
            <span aria-hidden className="mr-2 text-muted-foreground">$</span>{command}
          </code>
          {copied === "command" ? <Check aria-hidden className="size-4 shrink-0" /> : <Copy aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
        </button>
        <button
          type="button"
          onClick={() => copy("prompt")}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-[13px] font-medium text-background hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring"
        >
          {copied === "prompt" ? <Check aria-hidden className="size-4" /> : <Sparkles aria-hidden className="size-4" />}
          {copied === "prompt" ? "Prompt copied" : "Copy AI prompt"}
        </button>
      </div>
      <span role="status" className="sr-only">{copied && (copied === "prompt" ? "AI prompt copied" : "Install command copied")}</span>
      {manual && (
        <label className="block max-w-md p-2 text-sm">
          Copy the selected text manually.
          <textarea readOnly autoFocus onFocus={(event) => event.target.select()} value={manual} className="mt-2 block h-28 w-full rounded-lg bg-muted p-2 font-mono text-xs" />
        </label>
      )}
    </div>
  )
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

/** Layout offset of `el` inside `root`, ignoring transforms. */
function offsetTopWithin(el: HTMLElement, root: HTMLElement) {
  let top = 0
  let node: HTMLElement | null = el
  while (node && node !== root) {
    top += node.offsetTop
    node = node.offsetParent as HTMLElement | null
  }
  return node === root ? top : null
}

/** Whitish overlay covers the headline and meets the bluish field at the editor top plus BLUE_BELOW_EDITOR. */
function useHeroField(
  heroRef: React.RefObject<HTMLDivElement | null>,
  editorRef: React.RefObject<HTMLDivElement | null>,
) {
  const [field, setField] = React.useState<{ washTo: number; washFade: number; from: number; gridFrom: number; gridTo: number }>()

  React.useLayoutEffect(() => {
    const hero = heroRef.current
    const editor = editorRef.current
    if (!hero || !editor) return

    const update = () => {
      const top = offsetTopWithin(editor, hero)
      const height = hero.offsetHeight
      if (top == null || height <= 0) return
      const blueTop = Math.max(0, top + BLUE_BELOW_EDITOR)
      const edge = Math.min(WASH_FADE, WASH_EDGE)
      const fadeStart = Math.max(0, blueTop - edge)
      const bluePct = (blueTop / height) * 100
      const fadeStartPct = (fadeStart / height) * 100
      const stop = document.documentElement.classList.contains("dark") ? DARK_GLOW_STOP : LIGHT_GLOW_STOP
      // Place the glow's first visible stop on the split so the bluish field is present at the editor top.
      const from = Math.max(0, (bluePct - stop * 100) / (1 - stop))
      setField({
        washTo: Math.max(1, Math.round(blueTop)),
        washFade: Math.round(blueTop - fadeStart),
        from: Math.round(from * 10) / 10,
        gridFrom: Math.round(fadeStartPct * 10) / 10,
        gridTo: Math.round(Math.min(100, bluePct) * 10) / 10,
      })
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(hero)
    observer.observe(editor)
    const theme = new MutationObserver(update)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    window.addEventListener("resize", update)
    void document.fonts?.ready.then(update)
    return () => {
      observer.disconnect()
      theme.disconnect()
      window.removeEventListener("resize", update)
    }
  }, [heroRef, editorRef])

  return field
}

export function Hero() {
  const ref = React.useRef<HTMLDivElement>(null)
  const editorRef = React.useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const notchMask = useHeroNotchMask(ref)
  const field = useHeroField(ref, editorRef)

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
        <GlowBackdrop
          from={field?.from ?? 28}
          gridFrom={field?.gridFrom}
          gridTo={field?.gridTo}
          washTo={field?.washTo}
          washFade={field?.washFade ?? WASH_EDGE}
        />

        <div className="relative z-10 flex flex-col items-center px-[19px] pt-[150px] text-center max-md:pt-[120px]">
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
            className="mt-[29px] font-display text-[72px] leading-[1.02] font-medium tracking-tighter text-foreground max-lg:text-[56px] max-md:text-[40px]"
          >
            {hero.title.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </motion.h1>

          <motion.p
            {...rise(0.27)}
            className="mt-[24px] max-w-[656px] text-[20px] leading-[30px] font-normal tracking-tight text-muted-foreground max-md:text-[17px] max-md:leading-[26px]"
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
              </a>
            </Button>
            <Button asChild variant="subtle" size="pill" className="h-[46.5px] px-[24px]">
              <a href={hero.docsHref} target="_blank" rel="noopener noreferrer">
                {hero.docs}
                <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
              </a>
            </Button>
          </motion.div>
        </div>

        <HeroInstall />

        <div
          ref={editorRef}
          className="relative z-10 mx-auto mt-7 h-[560px] w-[1360px] max-w-[calc(100%-160px)] overflow-hidden max-lg:h-[500px] max-lg:max-w-[calc(100%-96px)] max-md:h-[420px] max-md:max-w-[calc(100%-56px)]"
        >
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 180 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.2, delay: 0.4, ease }}
          >
            <AppMockup />
          </motion.div>
        </div>
      </div>
    </section>
  )
}
