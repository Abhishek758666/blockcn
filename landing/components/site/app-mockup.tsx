"use client"

import dynamic from "next/dynamic"

import { cn } from "@/lib/utils"

const HeroEditor = dynamic(
  () => import("@/components/hero-editor").then((mod) => mod.HeroEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-sm text-muted-foreground">
        <p>Loading the Blockcn editor demo…</p>
        <p>Try slash commands, tables, media, and a whiteboard.</p>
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
        className="editor-theme relative flex h-[528px] scroll-mt-24 flex-col overflow-hidden rounded-[17.5px] bg-card text-left shadow-[0_1px_2px_rgb(0_0_0/0.04)]"
      >
        <HeroEditor />
      </div>
    </div>
  )
}
