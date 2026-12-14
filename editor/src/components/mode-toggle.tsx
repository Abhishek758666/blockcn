import { MoonIcon, SunIcon } from "./editor/icons"
import { useTheme } from "next-themes"

import { Button } from "@/components/ui/button"

export function ModeToggle() {
  const { theme, setTheme } = useTheme();

  const handleClick = () => {
    setTheme(theme === "light" ? "dark" : "light");
  }

  return (
   
        <Button variant="outline" onClick={handleClick} size="icon" aria-label="Toggle theme">
          <span className="relative">
            {theme === "light" ? <SunIcon className="scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" /> : <MoonIcon className="scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />}
          </span>
        </Button>
      
  )
}
