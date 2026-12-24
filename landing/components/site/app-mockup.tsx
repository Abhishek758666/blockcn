"use client"

import dynamic from "next/dynamic"

import { cn } from "@/lib/utils"

const HeroEditor = dynamic(
  () => import("@/components/hero-editor").then((mod) => mod.HeroEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full flex-col" aria-busy="true" aria-label="Loading the Blockcn editor">
        <div className="flex min-h-0 flex-1 p-[10px] ps-0 max-lg:ps-[10px]">
          <div className="hidden w-[20.52%] min-w-[232px] shrink-0 flex-col gap-2 px-4 pt-5 lg:flex">
            <span className="h-4 w-28 rounded bg-muted" />
            <span className="mt-4 h-3 w-16 rounded bg-muted" />
            <span className="h-3.5 w-24 rounded bg-muted/80" />
            <span className="h-3.5 w-20 rounded bg-muted/70" />
            <span className="h-3.5 w-16 rounded bg-muted/60" />
            <span className="h-3.5 w-28 rounded bg-muted/70" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[16px] border border-black/[0.06] bg-white dark:border-white/[0.07] dark:bg-[#1e1e1d]">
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
        "rounded-[36px] border border-white/70 bg-white/40 p-[15px] max-md:rounded-[26px] max-md:p-[7px]",
        "dark:border-white/10 dark:bg-white/[0.05]",
        className
      )}
    >
      <div
        id="demo"
        className="editor-theme relative flex h-[760px] scroll-mt-24 flex-col overflow-hidden rounded-[20px] border border-black/[0.06] bg-[#f5f4f2] text-left dark:border-white/[0.07] dark:bg-[#151515] max-md:rounded-[18px] max-md:h-[620px]"
      >
        <HeroEditor />
      </div>
    </div>
  )
}
