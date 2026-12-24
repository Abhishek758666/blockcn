"use client"

import dynamic from "next/dynamic"

import { cn } from "@/lib/utils"

const HeroEditor = dynamic(
  () => import("@/components/hero-editor").then((mod) => mod.HeroEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full flex-col bg-background" aria-busy="true" aria-label="Loading the Blockcn editor">
        <div className="flex min-h-0 flex-1">
          <div className="hidden w-[232px] shrink-0 flex-col gap-2 border-e border-border px-4 pt-5 lg:flex">
            <span className="h-4 w-28 rounded bg-muted" />
            <span className="mt-4 h-8 rounded-md bg-muted/80" />
            <span className="h-8 rounded-md bg-muted/70" />
            <span className="h-8 rounded-md bg-muted/60" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-12 items-center border-b border-border px-6">
              <span className="h-3 w-24 rounded bg-muted" />
            </div>
            <div className="flex flex-1 flex-col gap-3 px-8 pt-5">
              <span className="h-28 rounded-lg bg-muted/70" />
              <span className="h-7 w-56 rounded-md bg-muted" />
              <span className="h-3 w-[88%] rounded bg-muted/80" />
              <span className="h-3 w-[72%] rounded bg-muted/70" />
            </div>
          </div>
        </div>
      </div>
    ),
  },
)

/** Live Blockcn editor in the Arclight glass bezel. */
export function AppMockup({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "rounded-[27px] border border-white/70 bg-white/40 p-[12px] shadow-[0_30px_80px_-24px_rgb(30_60_120/0.35)] backdrop-blur-md",
        "dark:border-white/10 dark:bg-white/[0.05] dark:shadow-[0_30px_80px_-24px_rgb(0_0_0/0.8)]",
        className
      )}
    >
      <div
        id="demo"
        className="editor-theme relative flex h-[760px] scroll-mt-24 flex-col overflow-hidden rounded-[17.5px] bg-card text-left shadow-[0_1px_2px_rgb(0_0_0/0.04)] max-md:h-[620px]"
      >
        <HeroEditor />
      </div>
    </div>
  )
}
