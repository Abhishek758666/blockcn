"use client"

import { useEffect, useRef, useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import { BorderBeam } from "border-beam"
import { ArrowUpRight, Check, ChevronDown, Copy } from "lucide-react"

import { howItWorks } from "@/lib/content"
import { REGISTRY_URL } from "@/lib/registry"
import { DOCS_URL } from "@/lib/site"
import { useOnScreen } from "@/lib/use-on-screen"
import { SectionHeading } from "./reveal"

const example = `import { BlockEditor } from "@/components/block-editor"

export default function Page() {
  return <BlockEditor />
}`

function CopyButton({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle")
  useEffect(() => {
    if (status === "idle") return
    const timer = window.setTimeout(() => setStatus("idle"), 2500)
    return () => window.clearTimeout(timer)
  }, [status])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus("copied")
    } catch {
      setStatus("failed")
    }
  }

  const prompt = label === "Copy prompt"
  return (
    <button type="button" onClick={copy} aria-label={label} title={label}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center ${prompt
        ? "h-8 min-w-[124px] gap-1.5 rounded-full bg-foreground px-3 text-[13px] font-medium text-background"
        : "size-9 gap-2 rounded-lg transition duration-150 motion-safe:active:scale-95 text-muted-foreground hover:bg-foreground/5 hover:text-foreground"}`}>
      <span key={status} className={prompt ? undefined : "motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-75 duration-200"}>
        {status === "copied" ? <Check size={prompt ? 14 : 16} className={prompt ? "text-emerald-700" : "text-emerald-400"} /> : <Copy size={prompt ? 14 : 16} />}
      </span>
      <span aria-live="polite" className={prompt || status === "failed" ? "" : "sr-only"}>
        {status === "copied" ? "Copied" : status === "failed" ? "Copy manually" : label}
      </span>
    </button>
  )
}

function Snippet({ text, label }: { text: string; label: string }) {
  return (
    <div className="mt-3 flex items-start gap-2 rounded-xl bg-card p-2 ring-1 ring-transparent transition-shadow hover:ring-white/15 focus-within:ring-white/25">
      <pre className="motion-safe:animate-in motion-safe:fade-in duration-200 min-w-0 flex-1 py-2 pl-2 font-mono text-[13px] leading-5 whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</pre>
      <CopyButton label={label} text={text} />
    </div>
  )
}

export function HowItWorks() {
  const reduce = useReducedMotion()
  const beamRef = useRef<HTMLDivElement>(null)
  const beamOnScreen = useOnScreen(beamRef)
  const [provider, setProvider] = useState("base")
  const [method, setMethod] = useState("Coding agent")
  const command = `npx shadcn@latest add ${REGISTRY_URL}/${provider}/editor.json`

  return (
    <section id="how-it-works" className="container-xl pt-24 md:pt-[130px]">
      <div className="install-panel mx-auto grid max-w-[1120px] gap-10 rounded-[32px] bg-ink px-[57px] py-16 text-ink-foreground max-md:px-6 max-md:py-10 lg:grid-cols-[40%_1fr] lg:gap-[6%]">
        <div>
          <SectionHeading
            title={howItWorks.title}
            subtitle={howItWorks.subtitle}
            className="text-left"
            subtitleClassName="mt-5 max-w-[390px] text-[16.5px] leading-7 text-muted-foreground"
          />
          <a href={DOCS_URL} className="group mt-6 inline-flex items-center gap-2 text-[15px] font-medium underline underline-offset-[5px] hover:no-underline">
            Configure add-ons <ArrowUpRight size={15} className="transition-transform duration-200 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
          </a>
        </div>

        <div className="min-w-0">
          <div role="group" aria-label="Installation method" className="flex gap-5 sm:gap-8 border-b border-border">
            {["Coding agent", "Manual setup"].map(name => (
              <button type="button" key={name} aria-pressed={method === name} onClick={() => setMethod(name)}
                className="relative cursor-pointer pt-1 pb-4 text-sm sm:text-[16px] font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:text-foreground">
                {name}
                {method === name && (
                  <motion.span
                    layoutId={reduce ? undefined : "install-method"}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-foreground"
                  />
                )}
              </button>
            ))}
          </div>
          {method === "Coding agent" ? (
            <div className="pt-6 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 duration-200">
              <p className="mb-4 text-[15px] text-muted-foreground">Paste this prompt into your agent with your project open.</p>
              <div className="rounded-[22px] border border-border bg-panel p-5 transition-colors duration-300 hover:border-white/25 focus-within:border-white/30 sm:p-6">
                <p className="text-[16px] leading-[1.7] [overflow-wrap:anywhere]">{howItWorks.prompt}</p>
                <div ref={beamRef} className="mt-6 flex justify-end">
                  <BorderBeam active={!reduce && beamOnScreen} theme="dark" size="line" borderRadius={16} className="install-prompt inline-flex rounded-full">
                    <CopyButton label="Copy prompt" text={howItWorks.prompt} />
                  </BorderBeam>
                </div>
              </div>
            </div>
          ) : (
            <ol className="space-y-6 pt-6 text-[15px] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 duration-200">
              <li className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="install-provider">1. Choose your <a href={`${DOCS_URL}/installation#prepare-the-project`} className="underline underline-offset-4">shadcn project’s</a> UI library</label>
                <div className="relative">
                  <select id="install-provider" value={provider} onChange={event => setProvider(event.target.value)}
                    className="h-9 cursor-pointer appearance-none rounded-lg bg-card pr-9 pl-3 text-sm">
                    <option value="base">Base UI</option>
                    <option value="radix">Radix</option>
                    <option value="aria">React Aria</option>
                  </select>
                  <ChevronDown size={15} className="pointer-events-none absolute top-2.5 right-3" />
                </div>
              </li>
              <li>2. Run this command in your project root
                <Snippet key={provider} label="Copy command" text={command} />
              </li>
              <li>3. Render the editor on your page
                <Snippet label="Copy code" text={example} />
              </li>
            </ol>
          )}
        </div>
      </div>
    </section>
  )
}
