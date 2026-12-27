"use client"

import * as React from "react"
import Link from "next/link"
import { flushSync } from "react-dom"
import { useTheme } from "next-themes"
import { Menu, Moon, Sun, X } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"

import { formatStars } from "@/lib/github"
import { navLinks } from "@/lib/content"
import { DOCS_URL, GITHUB_URL } from "@/lib/site"
import { cn } from "@/lib/utils"
import { BlockcnLogo, GitHubIcon } from "./brand"

const noopSubscribe = () => () => {}

function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme()
  const mounted = React.useSyncExternalStore(noopSubscribe, () => true, () => false)
  const isDark = mounted && resolvedTheme === "dark"

  return (
    <button
      type="button"
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => {
        const next = isDark ? "light" : "dark"
        const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        if (!doc.startViewTransition || reduce) setTheme(next)
        else doc.startViewTransition(() => flushSync(() => setTheme(next)))
      }}
      className={cn(
        "grid size-[39px] shrink-0 place-items-center rounded-full text-nav-foreground transition-colors duration-200 hover:bg-white/10 hover:text-white",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={isDark ? "sun" : "moon"}
          initial={{ rotate: -70, scale: 0.5, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          exit={{ rotate: 70, scale: 0.5, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="grid place-items-center"
        >
          {isDark ? <Sun className="size-[16px]" strokeWidth={1.7} /> : <Moon className="size-[16px]" strokeWidth={1.7} />}
        </motion.span>
      </AnimatePresence>
    </button>
  )
}

function GitHubLink({ stars, className }: { stars: number | null; className?: string }) {
  const label = stars == null ? "GitHub" : `GitHub, ${stars} stars`
  return (
    <a
      href={GITHUB_URL}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      className={cn(
        "inline-flex h-[39px] shrink-0 items-center gap-[7px] rounded-full px-[10px] text-[13px] text-nav-foreground transition-colors duration-200 hover:bg-white/10 hover:text-white",
        className,
      )}
    >
      <GitHubIcon className="size-[16px]" />
      {stars != null ? <span className="tabular-nums tracking-[-0.01em]">{formatStars(stars)}</span> : null}
    </a>
  )
}

export function SiteNav({ stars = null }: { stars?: number | null }) {
  const [active, setActive] = React.useState<string | null>(null)
  const [open, setOpen] = React.useState(false)

  React.useEffect(() => {
    const ids = navLinks.map((l) => l.id)
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[]
    if (!els.length) return

    let frame = 0
    let last: string | null = null
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const line = window.innerHeight * 0.4
        let current: string | null = null
        for (const el of els) {
          const r = el.getBoundingClientRect()
          if (r.top <= line && r.bottom > line) current = el.id
        }
        if (current === last) return
        last = current
        setActive(current)
      })
    }
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
    }
  }, [])

  return (
    <motion.header
      initial={{ y: -24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-none fixed inset-x-0 top-[25px] z-50 flex justify-center px-[13px]"
    >
      <nav
        aria-label="Main"
        className={cn(
          "pointer-events-auto flex h-[50px] w-full max-w-[700px] items-center rounded-2xl border border-nav-border bg-nav pr-[5.5px] pl-[14px] text-white md:pl-[21.5px]",
          "shadow-[inset_0_1px_0_rgb(255_255_255/0.32),inset_0_-1px_1px_rgb(0_0_0/0.45),0_2px_6px_rgb(0_0_0/0.14),0_18px_36px_-12px_rgb(0_0_0/0.36)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.12),inset_0_-1px_0_rgb(0_0_0/0.48),inset_0_0_0_1px_rgb(255_255_255/0.06),0_18px_40px_-11px_rgb(0_0_0/0.7)]",
          open && "h-auto flex-col items-stretch rounded-[25.5px] py-[10px]",
        )}
      >
        <div className="flex h-[51px] w-full items-center">
          <Link href="/" className="shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/40">
            <BlockcnLogo />
          </Link>

          <ul className="ml-[36px] hidden items-center gap-[22px] md:flex">
            {navLinks.map((link) => (
              <li key={link.id} className="flex">
                <a
                  href={`/#${link.id}`}
                  aria-current={active === link.id ? "true" : undefined}
                  className={cn(
                    "relative text-[14px] text-nav-foreground hover:text-white tracking-[-0.005em] transition-colors duration-300",
                    active === link.id && "text-white",
                  )}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="ml-auto flex items-center gap-[2px]">
            <GitHubLink stars={stars} className="max-md:gap-[5px] max-md:px-[6px]" />
            <ThemeToggle />
            <Link
              href={DOCS_URL}
              className="ml-[4px] inline-flex h-[39px] shrink-0 items-center whitespace-nowrap rounded-full bg-white px-[14px] text-[14px] font-medium tracking-[-0.005em] text-[#131311] shadow-[inset_0_1px_0_rgb(255_255_255/1),inset_0_-1px_0_rgb(0_0_0/0.06)] transition-[transform,background-color] duration-200 hover:bg-[#f7f7f6] active:scale-[0.97] md:px-[17.5px]"
            >
              Docs
            </Link>
            <button
              type="button"
              className="ml-[2px] grid size-[39px] place-items-center rounded-full text-white md:hidden"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
          </div>
        </div>

        {open ? (
          <ul className="space-y-[10px] px-[8px] pb-[10px] md:hidden">
            {navLinks.map((link) => (
              <li key={link.id}>
                <a
                  href={`/#${link.id}`}
                  onClick={() => setOpen(false)}
                  className="block py-[6px] text-[14px] text-nav-foreground hover:text-white"
                >
                  {link.label}
                </a>
              </li>
            ))}
            <li>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noreferrer"
                onClick={() => setOpen(false)}
                className="block py-[6px] text-[14px] text-nav-foreground hover:text-white"
              >
                GitHub{stars != null ? ` · ${formatStars(stars)}` : ""}
              </a>
            </li>
          </ul>
        ) : null}
      </nav>
    </motion.header>
  )
}
