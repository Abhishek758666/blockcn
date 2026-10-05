import { CopyCommand } from "@/components/landing/copy-command";
import { FolderCodeIcon, GripIcon } from "@/components/landing/icons";
import { Reveal } from "@/components/landing/reveal";

const STEPS = [
  {
    label: "01",
    title: "Pick your bundle",
    body: "Point shadcn's CLI at the registry and choose editor-shell, media-blocks, or the whole thing.",
    render: () => <CopyCommand command="pnpm dlx shadcn add https://blockcn.dev/r/editor-shell.json" />,
  },
  {
    label: "02",
    title: "It lands in your repo",
    body: "Real files, not a dependency — src/editor-core/ and src/components/editor/ show up ready to edit.",
    render: () => (
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 font-mono text-[13px] text-muted-foreground">
        <FolderCodeIcon className="size-4 shrink-0 text-brand" />
        src/components/editor/Editor.tsx
      </div>
    ),
  },
  {
    label: "03",
    title: "Drop in <Editor />",
    body: "It follows the CSS variables your shadcn theme already defines — light and dark, out of the box.",
    render: () => (
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 font-mono text-[13px] text-foreground">
        <span className="text-brand">{"<Editor"}</span> {"/>"}
      </div>
    ),
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="border-t border-border py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal as="h2" className="font-heading max-w-lg text-3xl font-medium tracking-tight italic sm:text-4xl">
          Install it like a component,{" "}
          <span className="text-muted-foreground not-italic">not a dependency.</span>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 gap-10 sm:grid-cols-3 sm:gap-8">
          {STEPS.map((step, i) => (
            <Reveal key={step.label} delay={i * 90} className="flex flex-col">
              <div className="mb-4 flex items-center gap-2 font-mono text-xs text-muted-foreground">
                <GripIcon className="size-3.5 text-brand/60" />
                {step.label}
              </div>
              <h3 className="text-base font-semibold">{step.title}</h3>
              <p className="mt-1.5 mb-4 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              <div className="mt-auto">{step.render()}</div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
