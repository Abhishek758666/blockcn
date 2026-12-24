import { MoonIcon, SunIcon } from "./editor/icons"
import { useTheme } from "next-themes"

import { Button } from "@/components/ui/button"

function themeLocked() {
  if (typeof window === "undefined") return false
  const theme = new URLSearchParams(window.location.search).get("theme")
  return theme === "light" || theme === "dark"
}

export function ModeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const dark = resolvedTheme === "dark"

  if (themeLocked()) return null

  return (
    <Button
      variant="outline"
      onClick={() => setTheme(dark ? "light" : "dark")}
      size="icon"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
    >
      <span className="relative">
        <SunIcon className="hidden size-4 dark:block" />
        <MoonIcon className="size-4 dark:hidden" />
      </span>
    </Button>
  )
}
