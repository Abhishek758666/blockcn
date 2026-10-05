import {
  ExportIcon,
  FormattingIcon,
  MediaStackIcon,
  SlashIcon,
  TableIcon,
  WhiteboardIcon,
} from "@/components/landing/icons";
import { Reveal } from "@/components/landing/reveal";

const FEATURES = [
  {
    icon: SlashIcon,
    title: "Slash commands",
    body: "Type / and pick a block — heading, checklist, table, image, whiteboard — same muscle memory as Notion.",
  },
  {
    icon: FormattingIcon,
    title: "Floating formatting",
    body: "Select text, get a toolbar right there. Bold, italic, code, links — no modal, no menu-diving.",
  },
  {
    icon: MediaStackIcon,
    title: "Media & embeds",
    body: "Images, video, audio, files, and links, each with their own inline chrome — not a generic upload button.",
  },
  {
    icon: TableIcon,
    title: "Real tables",
    body: "Row and column controls with a proper toolbar, not a markdown-table hack bolted onto a text block.",
  },
  {
    icon: WhiteboardIcon,
    title: "Whiteboards",
    body: "An Excalidraw block for diagrams that live inside the document, scene state and all.",
  },
  {
    icon: ExportIcon,
    title: "Export, your way",
    body: "Ship the doc out as clean HTML or Markdown — whiteboards flatten to images automatically.",
  },
];

export function Features() {
  return (
    <section id="features" className="border-t border-border py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal as="h2" className="font-heading max-w-lg text-3xl font-medium tracking-tight italic sm:text-4xl">
          Everything a real editor needs.{" "}
          <span className="text-muted-foreground not-italic">Nothing you didn&apos;t ask for.</span>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }, i) => (
            <Reveal key={title} delay={i * 60} className="group bg-card p-6 transition-colors hover:bg-accent sm:p-7">
              <span className="mb-4 flex size-9 items-center justify-center rounded-lg bg-brand/10 text-brand transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:rotate-3">
                <Icon className="size-4.5" />
              </span>
              <h3 className="text-base font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
