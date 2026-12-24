import * as React from "react"
import { Slot } from "radix-ui"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all outline-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 focus-visible:ring-[3px] focus-visible:ring-ring/50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        elevated:
          "bg-white text-[#131311] shadow-[0_1px_2px_rgb(0_0_0/0.06),0_8px_24px_-6px_rgb(0_0_0/0.14)] hover:shadow-[0_1px_2px_rgb(0_0_0/0.08),0_14px_30px_-8px_rgb(0_0_0/0.22)] hover:-translate-y-px active:translate-y-0 active:scale-[0.985]",
        glass:
          "border border-white/60 bg-white/45 text-[#131311] shadow-[0_8px_24px_-10px_rgb(0_0_0/0.18)] backdrop-blur-md hover:bg-white/65 dark:border-white/10 dark:bg-[#1b2440]/70 dark:text-white dark:hover:bg-[#22305a]/75",
        ink: "bg-primary text-primary-foreground hover:opacity-90 active:scale-[0.985]",
        light: "bg-white text-[#131311] hover:bg-white/90 active:scale-[0.985]",
        subtle:
          "bg-white text-[#131311] shadow-[inset_0_1px_0_rgb(255_255_255/1),0_1px_2px_rgb(0_0_0/0.04),0_8px_20px_-12px_rgb(0_0_0/0.16)] ring-1 ring-black/[0.06] hover:bg-[#fafafa] active:scale-[0.985] dark:bg-white/[0.08] dark:text-foreground dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.28)] dark:ring-white/[0.1] dark:hover:bg-white/[0.12]",
        brand:
          "bg-brand text-white shadow-[inset_0_1.5px_0_rgb(255_255_255/0.5),inset_0_-2px_4px_rgb(18_48_130/0.38),inset_0_0_0_1px_rgb(255_255_255/0.16),0_8px_18px_-10px_rgb(67_124_252/0.45)] hover:bg-[#3b74f0] active:scale-[0.985] dark:hover:bg-[#6aa0f8]",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        pill: "h-[46.5px] rounded-full px-[24px] text-[14.5px] tracking-[-0.005em] [&_svg:not([class*='size-'])]:size-[14.5px]",
        "pill-wide": "h-[48px] w-full rounded-full px-6 text-[14.5px] [&_svg:not([class*='size-'])]:size-[14.5px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
