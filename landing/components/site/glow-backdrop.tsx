import { cn } from "@/lib/utils"
import { PixelField } from "./pixel-field"

type GlowBackdropProps = {
  className?: string
  /** Where (0–100%) the brand glow starts rising from the bottom. */
  from?: number
}

/**
 * The signature Arclight canvas used by the hero and the closing CTA:
 *  1. a warm off-white (or charcoal) surface
 *  2. a brand-coloured glow rising from the bottom, made of slowly drifting blobs
 *  3. a 28px hairline grid that only shows where the glow is
 *  4. a pixel grid that lights up steadily around the pointer while it is over the section
 */
export function GlowBackdrop({ className, from = 50 }: GlowBackdropProps) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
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
          maskImage: `linear-gradient(to bottom, transparent var(--grid-mask-from), #000 ${Math.min(96, from + 30)}%)`,
          WebkitMaskImage: `linear-gradient(to bottom, transparent var(--grid-mask-from), #000 ${Math.min(96, from + 30)}%)`,
        }}
      />

      <PixelField />
    </div>
  )
}
