"use client"

import * as React from "react"
import { motion, useInView } from "motion/react"
import { Check, CircleCheck, FileCode2, Folder, Pin } from "lucide-react"

import { CopyCommand } from "@/components/copy-command"
import { steps } from "@/lib/content"
import { cn } from "@/lib/utils"

const panelCard =
  "rounded-[14.5px] bg-panel shadow-[0_0_0_1px_rgb(0_0_0/0.04),0_20px_50px_-19px_rgb(0_0_0/0.25)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.06),0_20px_50px_-19px_rgb(0_0_0/0.7)]"

const floatChip =
  "absolute flex items-center gap-[8px] rounded-full bg-panel shadow-[0_0_0_1px_rgb(0_0_0/0.04),0_12px_30px_-9.5px_rgb(0_0_0/0.25)] dark:bg-[#2a2a28] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.06),0_12px_30px_-9.5px_rgb(0_0_0/0.7)]"

export function InitVisual() {
  const [ready, setReady] = React.useState(false)

  return (
    <div className="relative w-[377.5px] max-w-full">
      <div className={cn(panelCard, "px-[20px] pt-[17.5px] pb-[20px]")}>
        <div className="text-[14.5px] font-medium">Initialize shadcn/ui</div>
        <div className="mt-[4px] text-[13px] text-muted-foreground">Tailwind CSS v4, then the Blockcn registry.</div>
        <div className="mt-[16px]">
          <CopyCommand command={steps[0].command} />
        </div>
        <button
          type="button"
          onClick={() => {
            setReady(true)
            setTimeout(() => setReady(false), 1800)
          }}
          className="mt-[13px] flex h-[40px] w-full items-center justify-center gap-[6.5px] rounded-full bg-primary text-[13.5px] font-medium text-primary-foreground transition-[opacity,transform] hover:opacity-90 active:scale-[0.99]"
        >
          {ready ? (
            <>
              <CircleCheck className="size-[14.5px]" /> Project ready
            </>
          ) : (
            "Mark as ready"
          )}
        </button>
      </div>
      <div className={cn(floatChip, "-right-[32px] -bottom-[24px] h-[33.5px] px-[14.5px]")}>
        <span className="text-[13px] font-medium">Vite or Next.js</span>
      </div>
    </div>
  )
}

const files = [
  { name: "editor-core/", kind: "folder" },
  { name: "components/editor/", kind: "folder" },
  { name: "slash-menu.tsx", kind: "file", pinned: true },
  { name: "formatting-toolbar.tsx", kind: "file" },
]

export function InstallVisual() {
  const ref = React.useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: "0px 0px -20% 0px" })
  const [pins, setPins] = React.useState<Record<string, boolean>>({ "slash-menu.tsx": true })

  return (
    <div ref={ref} className="relative w-[377.5px] max-w-full">
      <div className={cn(panelCard, "px-[16px] pt-[14.5px] pb-[19px]")}>
        <div className="text-[12px] text-muted-foreground">Copied into src/</div>
        <ul className="mt-[8px] space-y-[17px]">
          {files.map((c) => {
            const on = !!pins[c.name]
            return (
              <li key={c.name} className="flex items-center gap-[12px]">
                <span className="grid size-[35px] place-items-center rounded-[8px] bg-panel-muted text-muted-foreground">
                  {c.kind === "folder" ? <Folder className="size-[15px]" strokeWidth={1.6} /> : <FileCode2 className="size-[15px]" strokeWidth={1.6} />}
                </span>
                <span className="leading-tight">
                  <span className="block text-[13.5px] font-medium">{c.name}</span>
                  <span className="mt-[2.5px] block text-[12px] text-muted-foreground">Yours to edit</span>
                </span>
                <button
                  type="button"
                  aria-label={on ? `Unpin ${c.name}` : `Pin ${c.name}`}
                  aria-pressed={on}
                  onClick={() => setPins((p) => ({ ...p, [c.name]: !p[c.name] }))}
                  className="ml-auto grid size-[25.5px] place-items-center rounded-full transition-colors hover:bg-panel-muted"
                >
                  <motion.span
                    key={String(on)}
                    initial={{ rotate: on ? -30 : 0, scale: on ? 0.6 : 1 }}
                    animate={{ rotate: 0, scale: 1 }}
                    transition={{ type: "spring", stiffness: 500, damping: 18 }}
                  >
                    <Pin
                      className={cn("size-[14.5px]", on ? "fill-brand text-brand" : "text-muted-foreground/60")}
                      strokeWidth={1.7}
                    />
                  </motion.span>
                </button>
              </li>
            )
          })}
        </ul>
        <div className="mt-[16px]">
          <CopyCommand command={steps[1].command} />
        </div>
      </div>

      <div className={cn(floatChip, "-bottom-[35px] -left-[32px] h-[56px] w-[246.5px] rounded-[13px] pr-[11px] pl-[9.5px]")}>
        <span className="grid size-[35px] place-items-center rounded-[8px] bg-brand-soft text-brand">
          <FileCode2 className="size-[15px]" strokeWidth={1.7} />
        </span>
        <span className="flex-1">
          <span className="flex items-baseline justify-between">
            <span className="text-[13.5px] font-medium">Files in your repo</span>
            <span className="text-[12px] text-muted-foreground">src/</span>
          </span>
          <span className="mt-[7px] block h-[3px] overflow-hidden rounded-full bg-panel-muted">
            <motion.span
              className="block h-full rounded-full bg-brand"
              initial={{ width: "0%" }}
              animate={inView ? { width: "100%" } : {}}
              transition={{ duration: 1.4, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
            />
          </span>
        </span>
      </div>
    </div>
  )
}

export function EditorVisual() {
  const [done, setDone] = React.useState([true, true, false])
  const tasks = ["Import Editor from your components", "Pass the editor instance", "Theme it with CSS variables"]

  return (
    <div className="relative w-[377.5px] max-w-full">
      <div className={cn(panelCard, "px-[20px] pt-[20px] pb-[17.5px]")}>
        <span className="inline-flex h-[24px] items-center gap-[5px] rounded-[7px] bg-brand-soft px-[7px] text-[12px] font-medium text-brand-ink">
          <CircleCheck className="size-[13px]" strokeWidth={1.8} />
          Client component
        </span>
        <div className="mt-[11px] font-mono text-[15px] tracking-[-0.01em]">{`<Editor editor={editor} />`}</div>
        <div className="mt-[8px] text-[13px] text-muted-foreground">Follows light and dark from your shadcn theme.</div>

        <ul className="mt-[21px] space-y-[17px] text-[13px]">
          {tasks.map((t, i) => (
            <li key={t}>
              <button
                type="button"
                role="checkbox"
                aria-checked={done[i]}
                onClick={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))}
                className="group flex items-center gap-[11px] text-left"
              >
                <span
                  className={cn(
                    "grid size-[18.5px] place-items-center rounded-[5px] border transition-colors duration-200",
                    done[i] ? "border-brand bg-brand text-white" : "border-border bg-panel group-hover:border-muted-foreground/50"
                  )}
                >
                  <motion.span
                    initial={false}
                    animate={{ scale: done[i] ? 1 : 0, opacity: done[i] ? 1 : 0 }}
                    transition={{ type: "spring", stiffness: 600, damping: 28 }}
                  >
                    <Check className="size-[11px]" strokeWidth={2.6} />
                  </motion.span>
                </span>
                <span className={cn("relative transition-colors duration-300", done[i] ? "text-muted-foreground/70" : "text-foreground")}>
                  {t}
                  <span
                    className={cn(
                      "absolute top-1/2 left-0 h-px origin-left bg-current transition-transform duration-300",
                      done[i] ? "scale-x-100" : "scale-x-0"
                    )}
                    style={{ width: "100%" }}
                  />
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-[16px]">
          <CopyCommand command={steps[2].command} />
        </div>
      </div>

      <div className={cn(floatChip, "-top-[21.5px] -right-[32px] h-[37px] pr-[16px] pl-[13px] text-[13px] font-medium")}>
        No package to upgrade
      </div>
    </div>
  )
}
