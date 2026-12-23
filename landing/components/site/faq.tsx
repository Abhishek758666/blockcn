"use client"

import { ArrowUpRight, Plus } from "lucide-react"

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/site/accordion"
import { faq } from "@/lib/content"
import { Reveal } from "./reveal"

export function Faq() {
  return (
    <section id="faq" className="container-xl grid gap-[38.5px] pt-[130.5px] xl:grid-cols-[1fr_55%] xl:gap-0">
      <Reveal>
        <h2 className="font-display text-[52px] leading-[55.12px] font-medium tracking-[-1.82px] max-lg:text-[44px] max-lg:leading-[1.06] max-md:text-[34px]">
          {faq.title.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </h2>
        <p className="mt-[17.5px] max-w-[400px] text-[20px] leading-[30px] font-normal tracking-normal text-muted-foreground">{faq.subtitle}</p>
        <a
          href={faq.docsHref}
          className="group mt-[28px] inline-flex items-center gap-[9.5px] text-[15px] font-medium text-foreground"
        >
          <span className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:100%_1px] bg-[position:0_100%] bg-no-repeat pb-[2.5px] transition-[background-size] duration-300 group-hover:bg-[length:0%_1px] group-hover:bg-[position:100%_100%]">
            {faq.docsLabel}
          </span>
          <ArrowUpRight className="size-[13px] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </a>
      </Reveal>

      <Reveal delay={0.08}>
        <Accordion type="single" collapsible defaultValue="item-0" className="space-y-[8px]">
          {faq.items.map((item, i) => (
            <AccordionItem
              key={item.q}
              value={`item-${i}`}
              className="rounded-[17.5px] border-0 bg-card transition-colors duration-300 hover:bg-accent/70 data-[state=open]:bg-card"
            >
              <AccordionTrigger
                className="group/trigger items-center py-[16px] pr-[16px] pl-[28px] text-[16px] font-medium tracking-[-0.01em] hover:no-underline [&[data-state=open]>svg]:rotate-0"
                icon={
                  <span className="relative grid size-[35px] shrink-0 place-items-center rounded-full bg-panel text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-[background-color,color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/trigger:scale-105 group-data-[state=open]/trigger:bg-primary group-data-[state=open]/trigger:text-primary-foreground">
                    <Plus
                      className="size-[13.5px] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[state=open]/trigger:rotate-45"
                      strokeWidth={1.8}
                    />
                  </span>
                }
              >
                {item.q}
              </AccordionTrigger>
              <AccordionContent className="max-w-[560px] px-[28px] pt-[3px] pb-[27px] text-[14.5px] leading-[25px] text-muted-foreground">
                {item.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Reveal>
    </section>
  )
}
