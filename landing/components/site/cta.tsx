import { ArrowRight } from "lucide-react"

import { Button } from "@/components/site/button"
import { cta } from "@/lib/content"
import { GlowBackdrop } from "./glow-backdrop"
import { Reveal } from "./reveal"

export function Cta() {
  return (
    <section aria-label="Get started" className="container-xl pt-[128px]">
      <div className="relative isolate overflow-hidden rounded-[32px] bg-surface">
        <GlowBackdrop from={54} />
        <Reveal className="relative z-10 flex min-h-[584px] flex-col items-center px-[19px] pt-[109.5px] text-center max-md:min-h-[448px] max-md:pt-[77px]">
          <h2 className="font-display text-[64px] leading-[1.04] font-medium tracking-[-0.035em] max-lg:text-[52px] max-md:text-[38px]">
            {cta.title.map((l) => (
              <span key={l} className="block">
                {l}
              </span>
            ))}
          </h2>
          <p className="mt-[17.5px] text-[20px] leading-[30px] font-normal tracking-normal text-muted-foreground max-md:text-[17px] max-md:leading-[26px]">
            {cta.subtitle.map((l) => (
              <span key={l} className="block">
                {l}
              </span>
            ))}
          </p>
          <div className="mt-[37px] flex flex-wrap items-center justify-center gap-[13px]">
            <Button asChild variant="elevated" size="pill" className="group px-[28px]">
              <a href={cta.primary.href} target="_blank" rel="noopener noreferrer">
                {cta.primary.label}
                <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
              </a>
            </Button>
            <Button asChild variant="glass" size="pill" className="px-[25.5px]">
              <a href={cta.secondary.href}>{cta.secondary.label}</a>
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
