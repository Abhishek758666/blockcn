import { StackLogo } from "@/components/Blocks/stack-logos"
import { Reveal } from "./reveal"

const logos = ["Tiptap", "ProseMirror", "React", "shadcn/ui", "Yjs", "Hocuspocus"] as const

export function LogoStrip() {
  return (
    <section aria-label="Built on Tiptap, React, Yjs, and shadcn/ui" className="container-xl pt-[53.5px]">
      <Reveal className="flex flex-wrap items-center justify-center gap-x-[51px] gap-y-[25.5px] px-[25px] text-[#8b8b88] xl:flex-nowrap xl:justify-between dark:text-[#8d8d8a]">
        {logos.map((name) => (
          <span key={name} className="inline-flex items-center gap-[8px] transition-colors duration-300 hover:text-foreground">
            {name === "Hocuspocus" ? (
              <span className="text-[18px] font-semibold tracking-tight">H</span>
            ) : (
              <StackLogo name={name} className="size-[20px]" />
            )}
            <span className="text-[20px] font-medium tracking-[-0.02em]">{name}</span>
          </span>
        ))}
      </Reveal>
    </section>
  )
}
