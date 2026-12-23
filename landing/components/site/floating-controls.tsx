"use client"

import * as React from "react"
import { flushSync } from "react-dom"
import { useTheme } from "next-themes"
import { AnimatePresence, motion } from "motion/react"
import { Moon, Sun } from "lucide-react"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/site/tooltip"
import { cn } from "@/lib/utils"

  

const fab =
  "relative grid size-[43px] place-items-center rounded-full bg-floating text-foreground shadow-[0_0_0_1px_rgb(0_0_0/0.04),0_8px_24px_-6.5px_rgb(0_0_0/0.22)] transition-[transform,box-shadow,background-color] duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgb(0_0_0/0.05),0_14px_30px_-8px_rgb(0_0_0/0.3)] active:scale-95 dark:shadow-[0_0_0_1px_rgb(255_255_255/0.07),0_8px_24px_-6.5px_rgb(0_0_0/0.6)]"

function withTransition(update: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  if (!doc.startViewTransition || reduce) return update()
  doc.startViewTransition(() => flushSync(update))
}


const noopSubscribe = () => () => {}

export function FloatingControls() {
  const { resolvedTheme, setTheme } = useTheme()
  const mounted = React.useSyncExternalStore(noopSubscribe, () => true, () => false)

  const isDark = mounted && resolvedTheme === "dark"

  return (
    <div className="fixed right-[24px] bottom-[24px] z-50 flex items-center gap-[9px] max-md:right-[13px] max-md:bottom-[13px]">
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            onClick={() => withTransition(() => setTheme(isDark ? "light" : "dark"))}
            className={cn(fab, "overflow-hidden")}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isDark ? "sun" : "moon"}
                initial={{ rotate: -90, scale: 0.4, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: 90, scale: 0.4, opacity: 0 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="grid place-items-center"
              >
                {isDark ? <Sun className="size-[17px]" strokeWidth={1.6} /> : <Moon className="size-[17px]" strokeWidth={1.6} />}
              </motion.span>
            </AnimatePresence>
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" sideOffset={8}>
          {isDark ? "Light mode" : "Dark mode"}
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
