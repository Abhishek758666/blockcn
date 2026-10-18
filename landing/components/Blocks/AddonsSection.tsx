import { CopyCommand } from "@/components/copy-command";
import Text from "../ui/text";
import { installCommand } from "@/lib/registry";
import { Badge } from "@/components/ui/badge";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { FlutedBackground } from "@/components/ui/fluted-background";

const items = [
  {
    name: "Editor",
    item: "editor-shell",
    description: "The editor itself — install this first.",
    features: [
      "Paragraphs, headings, lists, to-dos, quotes, callouts, toggles, code",
      "Slash menu, drag handle and block menu",
      "Floating formatting toolbar and outline nav",
      "Media blocks and Excalidraw whiteboards",
      "HTML and Markdown export",
    ],
    highlighted: true,
  },
  {
    name: "Tables",
    item: "table-toolbar",
    description: "Real tables, not a markdown hack.",
    features: [
      "Table block with resizable columns",
      "Row and column toolbar",
      "Slash menu entry",
    ],
  },
  {
    name: "Ask AI",
    item: "ai-menu",
    description: "Notion-style AI that writes into the page.",
    features: [
      "Improve, rewrite, translate, summarize, generate",
      "Responses type in as a preview you accept or reject",
      "Bring your own backend — any model that streams text",
    ],
  },
  {
    name: "Collaboration",
    item: "collaboration",
    description: "Edit together in real time.",
    features: [
      "Yjs document sync with offline catch-up",
      "Live cursors with names and colors",
      "Presence avatars, self-hosted Hocuspocus or Tiptap Cloud",
    ],
  },
];

export function AddonsSection() {
  return (
    <section
      id="addons"
      className="relative isolate overflow-hidden  border-b border-x w-full scroll-mt-24"
    >
      <FlutedBackground variant="hanging" animated wave="left" />
      <div className="relative z-10 container mx-auto px-4 sm:px-6 py-12 lg:px-8">
        <div className="mx-auto max-w-2xl text-center mb-12">
          <Badge
            variant="outline"
            className="mb-4 border-white/40 bg-white/10 text-white backdrop-blur"
          >
            Free to install
          </Badge>
          <Text variant="heading2" className="mx-auto text-white">
            Install only what you need
          </Text>
          <Text variant="base" className="text-white/80 dark:text-white/75">
            Start with the editor, then add tables, AI, and collaboration as
            your product needs them. Every add-on is one command — and once
            it&apos;s installed, it&apos;s your code.
          </Text>
          <p className="mt-4 text-sm text-white/70">
            New to shadcn? Run{" "}
            <code className="rounded-md bg-white/15 px-1.5 py-0.5 font-mono text-xs text-white">
              npx shadcn@latest init
            </code>{" "}
            first.
          </p>
        </div>

        {/* Same glass bezel as the hero editor */}
        <div className="mx-auto max-w-5xl rounded-[22px] bg-white/20 p-2 ring-1 ring-white/40 backdrop-blur-md dark:bg-white/5 dark:ring-white/10">
          <div className="grid gap-px overflow-hidden rounded-2xl bg-border shadow-2xl shadow-black/20 ring-1 ring-black/5 md:grid-cols-2 dark:ring-white/10">
            {items.map((entry) => (
              <div
                key={entry.item}
                className={cn(
                  "relative flex flex-col gap-4 bg-card p-8",
                  entry.highlighted && "ring-1 ring-inset ring-primary/30",
                )}
              >
                <div>
                  <div className="mb-2 flex items-center gap-2">
                    <span className="text-lg font-medium tracking-tight">
                      {entry.name}
                    </span>
                    {entry.highlighted && (
                      <Badge className="bg-primary text-primary-foreground">
                        Start here
                      </Badge>
                    )}
                  </div>
                  <div className="text-muted-foreground text-balance text-sm">
                    {entry.description}
                  </div>
                </div>

                <ul role="list" className="space-y-3 text-sm">
                  {entry.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-3">
                      <Check
                        className="text-primary size-4 shrink-0"
                        strokeWidth={2.5}
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <CopyCommand
                  command={installCommand(entry.item)}
                  className="mt-auto"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
