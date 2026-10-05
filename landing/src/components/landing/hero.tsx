import { EditorMock } from "@/components/landing/editor-mock";
import { CopyCommand } from "@/components/landing/copy-command";
import { GripIcon } from "@/components/landing/icons";
import { Reveal } from "@/components/landing/reveal";

export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
      <div className="bg-blueprint-grid pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,black,transparent)]" />

      <GripIcon className="animate-float-y pointer-events-none absolute left-[6%] top-24 hidden size-8 -rotate-12 text-brand/25 lg:block" />
      <GripIcon
        className="animate-float-y pointer-events-none absolute right-[8%] top-40 hidden size-6 rotate-12 text-brand/20 lg:block"
        style={{ animationDelay: "1.4s" }}
      />

      <div className="mx-auto flex max-w-6xl flex-col items-center px-5 text-center sm:px-8">
        <Reveal as="span" className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 font-mono text-xs text-muted-foreground">
          <span className="size-1.5 rounded-full bg-brand" />
          shadcn/ui registry · not an npm package
        </Reveal>

        <Reveal as="h1" className="font-heading text-balance max-w-3xl text-4xl font-medium leading-[1.1] tracking-tight italic sm:text-5xl md:text-6xl">
          A Notion-style block editor you actually{" "}
          <span className="text-brand not-italic">own the code</span> for.
        </Reveal>

        <Reveal
          as="p"
          delay={120}
          className="mt-6 max-w-xl text-balance text-base text-muted-foreground sm:text-lg"
        >
          Slash commands, drag-and-drop blocks, tables, media, and whiteboards —
          installed straight into your repo with one shadcn command. No SDK,
          no lock-in, no black box.
        </Reveal>

        <Reveal delay={220} className="mt-9 flex w-full max-w-md flex-col items-center gap-3 sm:max-w-none sm:flex-row sm:justify-center">
          <a
            href="#demo"
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand px-6 text-sm font-medium text-brand-foreground shadow-sm transition-all hover:bg-brand/90 hover:shadow-md active:translate-y-px sm:w-auto"
          >
            See it edit
          </a>
          <div className="w-full sm:w-[300px]">
            <CopyCommand command="pnpm dlx shadcn add https://blockcn.dev/r/editor-shell.json" />
          </div>
        </Reveal>

        <Reveal delay={320} id="demo" className="mt-16 w-full max-w-2xl scroll-mt-24">
          <EditorMock />
        </Reveal>
      </div>
    </section>
  );
}
