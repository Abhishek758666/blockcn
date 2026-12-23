"use client"

import * as React from "react"
import { AnimatePresence, motion, useInView } from "motion/react"
import {
  Check,
  CircleCheck,
  FileText,
  Heading1,
  ImageIcon,
  ListChecks,
  Search,
  Sparkles,
  Table,
  Type,
} from "lucide-react"

import { features, type PersonKey } from "@/lib/content"
import { cn } from "@/lib/utils"
import { Face } from "./face"
import { Switch } from "./switch"

export function SlashVisual() {
  return (
    <div className="mask-fade-b h-[270.5px] overflow-hidden rounded-[13px] bg-panel px-[8px] pt-[8px] shadow-[0_1px_2px_rgb(0_0_0/0.04),0_10px_30px_-14.5px_rgb(0_0_0/0.18)]">
      <ul>
        {features.blocks.map((c) => (
          <li
            key={c.name}
            className="group flex h-[54px] cursor-default items-center gap-[12px] rounded-[9.5px] px-[8px] transition-colors duration-300 hover:bg-panel-muted"
          >
            <span className="grid size-[35px] shrink-0 place-items-center rounded-[8px] bg-panel-muted text-muted-foreground transition-colors duration-300 group-hover:bg-panel">
              <Type className="size-[15px]" strokeWidth={1.6} />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-[13.5px] font-medium text-foreground">{c.name}</span>
              <span className="mt-[2.5px] block truncate text-[12px] text-muted-foreground">{c.preview}</span>
            </span>
            <span className="text-[12px] text-muted-foreground/90">{c.time}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

const thread: { who: PersonKey; name: string; text: string; time?: string; root?: boolean }[] = [
  { who: "maya", name: "Maya Chen", time: "now", text: "I'll take the intro. Can you drop a table under the pricing notes?", root: true },
  { who: "daniel", name: "Daniel Okonkwo", text: "On it. Cursor is in the second column." },
  { who: "amara", name: "Amara Shah", text: "Looks good. I'll add the callout once this syncs." },
]

export function CollabVisual() {
  const ref = React.useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: "0px 0px -20% 0px" })
  return (
    <div ref={ref} className="pt-[3px] md:h-[270.5px]">
      {thread.map((m, i) => (
        <motion.div
          key={m.name}
          initial={{ opacity: 0, y: 10 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, delay: 0.15 + i * 0.18, ease: [0.22, 1, 0.36, 1] }}
          className={cn("flex gap-[12px]", m.root ? "" : "mt-[13.5px] ml-[44px] gap-[11px] max-md:ml-[19px]")}
        >
          <Face who={m.who} size={m.root ? 32 : 24} className={m.root ? "mt-[3px]" : "mt-[8px]"} />
          <div className="flex-1 rounded-[13px] bg-panel px-[13.5px] py-[12px] leading-tight shadow-[0_1px_2px_rgb(0_0_0/0.04),0_10px_30px_-14.5px_rgb(0_0_0/0.16)]">
            <div className="flex items-baseline gap-[8px]">
              <span className="text-[13px] font-medium">{m.name}</span>
              {m.time ? <span className="text-[11px] text-muted-foreground/80">{m.time}</span> : null}
            </div>
            <p className="mt-[5.5px] text-[13px] text-foreground/75">{m.text}</p>
          </div>
        </motion.div>
      ))}
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={inView ? { opacity: 1, scale: 1 } : {}}
        transition={{ type: "spring", stiffness: 380, damping: 22, delay: 0.85 }}
        className="mt-[11px] ml-[79px] inline-flex max-md:ml-[54.5px] h-[32px] origin-left items-center gap-[7px] rounded-[9.5px] bg-brand-soft px-[9.5px] text-[13.5px] font-medium text-foreground"
      >
        <CircleCheck className="size-[15px] text-brand" strokeWidth={1.7} />
        3 people editing
      </motion.div>
    </div>
  )
}

const QUERY = "summarize this"

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>
  const i = text.toLowerCase().indexOf(query.toLowerCase())
  if (i < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-[3px] bg-brand-soft px-[2px] text-foreground">{text.slice(i, i + query.length)}</mark>
      {text.slice(i + query.length)}
    </>
  )
}

export function AiVisual() {
  const ref = React.useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { margin: "0px 0px -15% 0px" })
  const [typed, setTyped] = React.useState(QUERY)

  React.useEffect(() => {
    if (!inView) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const run = (i: number, dir: 1 | -1) => {
      if (cancelled) return
      setTyped(QUERY.slice(0, i))
      let next = i + dir
      let nextDir = dir
      let wait = dir === 1 ? 70 + Math.random() * 70 : 28
      if (dir === 1 && i === QUERY.length) {
        nextDir = -1
        next = i - 1
        wait = 3600
      } else if (dir === -1 && i === 0) {
        nextDir = 1
        next = 1
        wait = 500
      }
      timer = setTimeout(() => run(next, nextDir), wait)
    }
    timer = setTimeout(() => run(QUERY.length, 1), 2400)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [inView])

  const q = typed.trim().length >= 3 ? typed.trim() : ""
  const results = [
    { icon: Sparkles, title: "Summarize this page", sub: "Ask AI · preview in the document" },
    { icon: FileText, title: "Rewrite in a shorter voice", sub: "Accept or reject the result" },
    { icon: Heading1, title: "Translate the selection", sub: "Bring your own model" },
  ]

  return (
    <div
      ref={ref}
      className="overflow-hidden rounded-[13px] bg-panel p-[8px] pb-[13px] md:h-[212px] shadow-[0_1px_2px_rgb(0_0_0/0.04),0_10px_30px_-14.5px_rgb(0_0_0/0.18)]"
    >
      <div className="flex h-[40px] items-center gap-[9.5px] rounded-[11px] bg-panel-muted px-[12px]">
        <Search className="size-[13.5px] text-muted-foreground" strokeWidth={1.8} />
        <span className="text-[13.5px] text-foreground">
          {typed}
          <span className="ml-px inline-block h-[16px] w-px translate-y-[3px] animate-caret bg-foreground" />
        </span>
      </div>
      <ul className="mt-[13.5px] space-y-[17.5px] px-[8px]">
        {results.map(({ icon: Icon, title, sub }, i) => (
          <motion.li
            key={title}
            animate={{ opacity: q ? 1 : 0.35 }}
            transition={{ duration: 0.25, delay: q ? i * 0.05 : 0 }}
            className="flex items-center gap-[12px]"
          >
            <span className="grid size-[32px] shrink-0 place-items-center rounded-[8px] bg-panel-muted text-muted-foreground">
              <Icon className="size-[14.5px]" strokeWidth={1.6} />
            </span>
            <span className="leading-tight">
              <span className="block text-[13px] font-medium">
                <Highlight text={title} query={q} />
              </span>
              <span className="mt-[2.5px] block text-[11px] text-muted-foreground">{sub}</span>
            </span>
          </motion.li>
        ))}
      </ul>
    </div>
  )
}

const mediaPeople: PersonKey[] = ["maya", "daniel", "amara", "jonah"]

export function MediaVisual() {
  const ref = React.useRef<HTMLDivElement>(null)
  const inView = useInView(ref)
  const [active, setActive] = React.useState(0)

  React.useEffect(() => {
    if (!inView) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = setInterval(() => setActive((s) => (s + 1) % mediaPeople.length), 2800)
    return () => clearInterval(id)
  }, [inView])

  return (
    <div
      ref={ref}
      className="rounded-[13px] bg-panel p-[13px] md:h-[227px] shadow-[0_1px_2px_rgb(0_0_0/0.04),0_10px_30px_-14.5px_rgb(0_0_0/0.18)]"
    >
      <div className="flex items-center gap-[11px]">
        <span className="grid size-[35px] place-items-center rounded-[9px] bg-brand-soft text-brand">
          <Table className="size-[15px]" strokeWidth={1.7} />
        </span>
        <span className="leading-tight">
          <span className="block text-[13.5px] font-medium">Launch notes</span>
          <span className="mt-[2.5px] block text-[12px] text-muted-foreground">Table, image, and whiteboard</span>
        </span>
      </div>

      <div className="mt-[14.5px] flex items-center gap-[8px]">
        {mediaPeople.map((p, i) => (
          <span key={p} className="relative">
            <span
              className={cn(
                "block rounded-full p-[2px] ring-2 transition-[box-shadow,--tw-ring-color] duration-500",
                i === active ? "ring-brand" : "ring-transparent"
              )}
            >
              <Face who={p} size={38} />
            </span>
            <AnimatePresence>
              {i === active ? (
                <motion.span
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 26 }}
                  className="absolute -right-[2px] -bottom-[2px] grid size-[17.5px] place-items-center rounded-full bg-brand ring-2 ring-panel"
                >
                  <span className="size-[6px] rounded-full bg-white" />
                </motion.span>
              ) : null}
            </AnimatePresence>
          </span>
        ))}
      </div>

      <div className="mt-[13px] rounded-[11px] bg-panel-muted px-[12px] py-[10.5px]">
        <div className="text-[12px] text-muted-foreground">In this page</div>
        <ul className="mt-[6.5px] space-y-[6.5px] text-[13px]">
          {[
            { icon: ImageIcon, label: "Hero image uploaded" },
            { icon: ListChecks, label: "Pricing table resized" },
          ].map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-[9.5px]">
              <Check className="size-[13px] text-brand" strokeWidth={2} />
              <Icon className="size-[13px] text-muted-foreground" strokeWidth={1.7} />
              {label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

const controls = [
  { title: "HTML export", sub: "Clean markup for your CMS", on: true },
  { title: "Markdown export", sub: "Keep the page in your repo", on: true },
  { title: "Word download", sub: "Share a copy outside the app", on: false },
  { title: "Print to PDF", sub: "From the export menu", on: true },
]

export function ExportVisual() {
  return (
    <div className="rounded-[13px] bg-panel px-[16px] py-[9.5px] md:h-[227px] shadow-[0_1px_2px_rgb(0_0_0/0.04),0_10px_30px_-14.5px_rgb(0_0_0/0.18)]">
      <ul>
        {controls.map(({ title, sub, on }) => (
          <li key={title} className="flex min-h-[52px] items-center gap-[12px]">
            <span className="grid size-[35px] shrink-0 place-items-center rounded-[8px] bg-panel-muted text-muted-foreground">
              <FileText className="size-[14.5px]" strokeWidth={1.6} />
            </span>
            <label htmlFor={`ctl-${title}`} className="min-w-0 flex-1 cursor-pointer leading-tight">
              <span className="block text-[13.5px] font-medium">{title}</span>
              <span className="mt-[2.5px] block text-[12px] text-muted-foreground">{sub}</span>
            </label>
            <Switch
              id={`ctl-${title}`}
              defaultChecked={on}
              aria-label={title}
              className={cn(
                "h-[24px] w-[40px] border-0 shadow-none data-[state=checked]:bg-brand data-[state=unchecked]:bg-[#e6e6e4] dark:data-[state=unchecked]:bg-[#3a3a38]",
                "[&>span]:size-[19px] [&>span]:!bg-white [&>span]:shadow-[0_1px_3px_rgb(0_0_0/0.25)] [&>span]:transition-transform [&>span]:duration-300 [&>span]:ease-[cubic-bezier(0.22,1,0.36,1)] [&>span]:data-[state=checked]:translate-x-[18.5px] [&>span]:data-[state=unchecked]:translate-x-[2.5px]"
              )}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
