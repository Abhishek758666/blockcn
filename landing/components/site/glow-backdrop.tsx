import type { CSSProperties } from "react"

import { cn } from "@/lib/utils"
import { PixelField } from "./pixel-field"

type GlowBackdropProps = {
  className?: string
  style?: CSSProperties
  /** Where (0–100%) the brand glow starts rising from the bottom. */
  from?: number
  /** Where (0–100%) the hairline grid starts. Defaults to the theme token. */
  gridFrom?: number
  /** Where (0–100%) the hairline grid is fully visible. Defaults to just after the glow start. */
  gridTo?: number
  /** Height of the surface wash that covers the glow, in px. */
  washTo?: number
  /** Soft fade at the bottom of the wash, in px. */
  washFade?: number
}

/**
 * The signature Arclight canvas used by the hero and the closing CTA:
 *  1. a warm off-white (or charcoal) surface
 *  2. a brand-coloured glow rising from the bottom, made of slowly drifting blobs
 *  3. a 28px hairline grid that only shows where the glow is
 *  4. a pixel grid that lights up steadily around the pointer while it is over the section
 */
export function GlowBackdrop({ className, style, from = 50, gridFrom, gridTo, washTo, washFade = 44 }: GlowBackdropProps) {
  const gridStart = gridFrom == null ? "var(--grid-mask-from)" : `${gridFrom}%`
  const gridEnd = gridTo == null ? `${Math.min(96, from + 30)}%` : `${gridTo}%`
  const washMask = `linear-gradient(to bottom, #000 calc(100% - ${washFade}px), transparent)`
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)} style={style}>
      {/* base glow */}
      <div
        className="glow-base absolute inset-0"
        style={{ opacity: "var(--glow-strength)", ["--from" as string]: from }}
      />

      {/* drifting blobs give the glow its uneven, breathing top edge */}
      <div
        className="absolute inset-x-[-10%] bottom-[-18%] h-[62%]"
        style={{ opacity: "calc(var(--glow-strength) * 0.5)" }}
      >
        <div
          className="absolute bottom-0 left-[-6%] h-[78%] w-[58%] animate-drift-a rounded-[50%] blur-[38.5px]"
          style={{ background: "radial-gradient(closest-side, var(--brand-glow), transparent)" }}
        />
        <div
          className="absolute right-[-6%] bottom-[4%] h-[86%] w-[56%] animate-drift-b rounded-[50%] blur-[41.5px]"
          style={{ background: "radial-gradient(closest-side, var(--brand-glow), transparent)" }}
        />
        <div
          className="absolute bottom-[8%] left-[30%] h-[60%] w-[34%] animate-drift-c rounded-[50%] opacity-70 blur-[45px]"
          style={{ background: "radial-gradient(closest-side, var(--surface), transparent)" }}
        />
      </div>

      {/* hairline grid, revealed only where the glow lives */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          backgroundPosition: "6px 1px",
          maskImage: `linear-gradient(to bottom, transparent ${gridStart}, #000 ${gridEnd})`,
          WebkitMaskImage: `linear-gradient(to bottom, transparent ${gridStart}, #000 ${gridEnd})`,
        }}
      />

      {washTo ? (
        <div
          className="absolute inset-x-0 top-0 bg-surface dark:bg-[#121110]"
          style={{
            height: washTo,
            maskImage: washMask,
            WebkitMaskImage: washMask,
          }}
        />
      ) : null}

      <PixelField />
    </div>
  )
}
