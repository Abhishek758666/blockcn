import { CheckIcon } from "@/components/landing/icons";
import { Reveal } from "@/components/landing/reveal";

const ROWS = [
  {
    typical: "npm install, lives in node_modules",
    blockcn: "shadcn add, lives in src/",
  },
  {
    typical: "Wait for a PR or a release to change behavior",
    blockcn: "Open the block file and edit it directly",
  },
  {
    typical: "Theming via a JS prop or config object",
    blockcn: "Theming via the CSS variables your shadcn theme already has",
  },
  {
    typical: "Breaking changes on every major version",
    blockcn: "No version to upgrade — it's your code now",
  },
];

export function OwnTheCode() {
  return (
    <section id="own-the-code" className="border-t border-border py-20 sm:py-28">
      <div className="mx-auto max-w-4xl px-5 sm:px-8">
        <Reveal as="h2" className="font-heading text-balance text-3xl font-medium tracking-tight italic sm:text-4xl">
          Not an SDK you install. Code you own.
        </Reveal>
        <Reveal as="p" delay={100} className="mt-4 max-w-xl text-muted-foreground">
          Most editor SDKs hand you a black box and a prop table. blockcn hands you the actual
          Tiptap schema, the drag-and-drop logic, and the shadcn chrome — sitting in your repo,
          under your version control, from the first install.
        </Reveal>

        <Reveal delay={180} className="mt-10 overflow-hidden rounded-2xl border border-border">
          <div className="grid grid-cols-2 border-b border-border bg-muted/40 text-sm font-medium">
            <div className="px-5 py-3 text-muted-foreground">Typical editor SDK</div>
            <div className="px-5 py-3 text-brand">blockcn</div>
          </div>
          {ROWS.map((row, i) => (
            <div key={row.typical} className={i !== 0 ? "border-t border-border" : undefined}>
              <div className="grid grid-cols-2">
                <div className="px-5 py-4 text-sm text-muted-foreground">{row.typical}</div>
                <div className="flex items-start gap-2 border-l border-border px-5 py-4 text-sm">
                  <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-brand" />
                  <span>{row.blockcn}</span>
                </div>
              </div>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
