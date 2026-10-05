import { CopyCommand } from "@/components/landing/copy-command";
import { GripIcon } from "@/components/landing/icons";
import { Reveal } from "@/components/landing/reveal";

export function FinalCta() {
  return (
    <section className="relative overflow-hidden border-t border-border py-24 sm:py-32">
      <div className="bg-blueprint-grid pointer-events-none absolute inset-0 -z-10 opacity-40 [mask-image:radial-gradient(ellipse_50%_60%_at_50%_50%,black,transparent)]" />

      <div className="mx-auto flex max-w-2xl flex-col items-center px-5 text-center sm:px-8">
        <GripIcon className="animate-float-y mb-6 size-8 text-brand" />

        <Reveal as="h2" className="font-heading text-balance text-3xl font-medium tracking-tight italic sm:text-4xl">
          Your repo. Your blocks.
        </Reveal>
        <Reveal as="p" delay={100} className="mt-4 text-muted-foreground">
          One command, and the editor is yours to bend into whatever your product needs next.
        </Reveal>

        <Reveal delay={200} className="mt-8 flex w-full max-w-md flex-col items-center gap-3 sm:max-w-none sm:flex-row sm:justify-center">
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
      </div>
    </section>
  );
}
