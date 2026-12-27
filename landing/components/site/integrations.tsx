"use client"

import { useRef } from "react"
import {
  ArrowUpRight,
  AtSign,
  Bold,
  CodeXml,
  Columns2,
  FileText,
  Heading1,
  ImageIcon,
  Link2,
  List,
  ListOrdered,
  ListTodo,
  MessageSquare,
  Minus,
  Quote,
  Smile,
  Sparkles,
  Table,
  ToggleLeft,
  Type,
  Users,
  Video,
  Workflow,
  type LucideIcon,
} from "lucide-react"

import { integrations } from "@/lib/content"
import { useOnScreen } from "@/lib/use-on-screen"
import { cn } from "@/lib/utils"
import { Reveal, SectionHeading } from "./reveal"

const icons: Record<string, LucideIcon> = {
  Paragraph: Type,
  Heading: Heading1,
  "Bullet list": List,
  "Numbered list": ListOrdered,
  "To-do": ListTodo,
  Quote: Quote,
  Callout: MessageSquare,
  Toggle: ToggleLeft,
  Code: CodeXml,
  Divider: Minus,
  Image: ImageIcon,
  Video: Video,
  File: FileText,
  Table: Table,
  Whiteboard: Workflow,
  Mention: AtSign,
  Link: Link2,
  Emoji: Smile,
  Math: Bold,
  Columns: Columns2,
  "Ask AI": Sparkles,
  Comments: MessageSquare,
  Suggestions: FileText,
  Versions: FileText,
  Collaboration: Users,
  Export: FileText,
  Outline: List,
  "Slash menu": Type,
  "Drag handle": List,
  Toolbar: Bold,
}

function Chip({ label }: { label: string }) {
  const Icon = icons[label] ?? FileText
  return (
    <span className="group/chip inline-flex h-[54.5px] shrink-0 items-center gap-[13px] rounded-[14.5px] bg-card pr-[21px] pl-[9.5px] transition-colors duration-300 hover:bg-accent">
      <span className="grid size-[35px] place-items-center rounded-[9px] bg-panel text-muted-foreground shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-[color,transform] duration-300 group-hover/chip:-rotate-6 group-hover/chip:text-brand">
        <Icon className="size-[15px]" strokeWidth={1.6} />
      </span>
      <span className="text-[15px] font-medium tracking-[-0.005em] text-foreground">{label}</span>
    </span>
  )
}

function MarqueeRow({
  items,
  reverse,
  duration,
  playing,
}: {
  items: readonly string[]
  reverse?: boolean
  duration: number
  playing: boolean
}) {
  return (
    <div className="group/row flex overflow-hidden">
      <div
        className={cn(
          "flex w-max shrink-0 gap-[14.5px] pr-[14.5px] will-change-transform group-hover/row:[animation-play-state:paused]",
          reverse ? "animate-marquee-right" : "animate-marquee-left"
        )}
        style={{
          ["--marquee-duration" as string]: `${duration}s`,
          animationPlayState: playing ? undefined : "paused",
        }}
      >
        {[...items, ...items].map((label, i) => (
          <Chip key={`${label}-${i}`} label={label} />
        ))}
      </div>
    </div>
  )
}

export function Integrations() {
  const marqueeRef = useRef<HTMLDivElement>(null)
  const playing = useOnScreen(marqueeRef)

  return (
    <section id="addons" className="container-xl pt-[132px]">
      <SectionHeading
        title={
          <>
            <span className="block">{integrations.title[0]}</span>
            <span className="block">{integrations.title[1]}</span>
          </>
        }
        subtitle={integrations.subtitle}
      />

      <Reveal className="mask-fade-x mt-[69px] space-y-[13.5px] px-0 lg:px-[14.5px]">
        <div ref={marqueeRef} className="space-y-[13.5px]">
          <MarqueeRow items={integrations.rows[0]} duration={72} playing={playing} />
          <MarqueeRow items={integrations.rows[1]} duration={80} reverse playing={playing} />
          <MarqueeRow items={integrations.rows[2]} duration={68} playing={playing} />
        </div>
      </Reveal>

      <Reveal className="mt-[41.5px] text-center">
        <a
          href={integrations.moreHref}
          className="group inline-flex items-center gap-[8px] text-[15px] font-medium text-foreground"
        >
          <span className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:100%_1px] bg-[position:0_100%] bg-no-repeat pb-[2.5px] transition-[background-size] duration-300 group-hover:bg-[length:0%_1px] group-hover:bg-[position:100%_100%]">
            {integrations.moreLabel}
          </span>
          <ArrowUpRight className="size-[13.5px] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </a>
      </Reveal>
    </section>
  )
}
