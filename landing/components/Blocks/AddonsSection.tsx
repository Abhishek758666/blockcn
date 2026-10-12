import { CopyCommand } from "@/components/copy-command";
import Text from "../ui/text";
import { installCommand } from "@/lib/registry";
import { Badge } from "@/components/ui/badge";
import { FlickeringGrid } from "@/components/ui/flickering-grid";
import { Check } from "lucide-react";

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
      className="relative overflow-hidden border-x border-b bg-purple-50/50 px-6 scroll-mt-24 dark:bg-purple-800/10"
    >
      <FlickeringGrid
        className="absolute inset-0 z-0"
        squareSize={4}
        gridGap={6}
        flickerChance={0.3}
        maxOpacity={0.45}
        color="rgb(126, 34, 206)"
        darkColor="rgb(216, 180, 254)"
      />
      <div className="relative z-10 container mx-auto px-4 sm:px-6 py-12 lg:px-8">
        <div className="mx-auto max-w-2xl text-center mb-12">
          <Badge variant="outline" className="mb-4">
            Free to install
          </Badge>
          <Text variant="heading2" className="mx-auto">
            Install only what you need
          </Text>
          <Text variant="base">
            Start with the editor, then add tables, AI, and collaboration as
            your product needs them. Every add-on is one command — and once
            it&apos;s installed, it&apos;s your code.
          </Text>
        </div>

        <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-2">
          {items.map((entry) => (
            <div
              key={entry.item}
              className={`flex flex-col gap-6 p-8 ${
                entry.highlighted
                  ? "rounded-xl bg-card border-transparent shadow-xl ring-1 ring-primary/30"
                  : "rounded-xl bg-muted border"
              }`}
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
    </section>
  );
}
