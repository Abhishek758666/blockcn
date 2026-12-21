import { CopyCommand } from "@/components/copy-command";
import Text from "../ui/text";
import { installCommand } from "@/lib/registry";
import { Badge } from "@/components/ui/badge";
import { Check } from "../../../editor/src/components/editor/icons";
import { cn } from "@/lib/utils";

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
      className="relative isolate overflow-hidden bg-primary border-b border-x w-full scroll-mt-24"
    >
      <RibbonBackground />
      <div className="relative z-10 container mx-auto px-4 sm:px-6 py-12 lg:px-8">
        <div className="mx-auto max-w-2xl text-center mb-12 space-y-4">
          <Badge
            variant="outline"
            className="mb-6 border-white/40 bg-white/10 text-white backdrop-blur"
          >
            Free to install
          </Badge>
          <Text variant="heading2" className="mx-auto text-white">
            Install the editor and add-ons you need
          </Text>
          <Text variant="base" className="text-white/80 dark:text-white/75">
            Start with the editor, then add tables, AI, and collaboration as
            your product needs them. Or install every feature with one command.
            Once it&apos;s installed, it&apos;s your code.
          </Text>
          {/*           <Text variant="sm" className="mt-4 font-normal text-white/70 dark:text-white/70">
            New to shadcn? Run{" "}
            <code className="rounded-md bg-white/15 px-1.5 py-0.5 font-mono text-xs text-white">
              npx shadcn@latest init
            </code>{" "}
            first, then add the Blockcn registry to{" "}
            <code className="rounded-md bg-white/15 px-1.5 py-0.5 font-mono text-xs text-white">
              components.json
            </code>
            :
          </Text> */}
          {/* <pre className="mx-auto mt-3 w-fit max-w-full overflow-x-auto rounded-xl bg-black/20 px-4 py-3 text-left font-mono text-xs leading-relaxed text-white ring-1 ring-white/20">
            {REGISTRY_CONFIG}
          </pre> */}
        </div>

        {/* Same glass bezel as the hero editor */}
        <div className="mx-auto max-w-5xl rounded-[26px] bg-white/20 p-2 ring-1 ring-white/40 backdrop-blur-md dark:bg-white/5 dark:ring-white/10">
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            <div className="flex flex-col gap-4 rounded-[18px] bg-card p-6 shadow-lg shadow-black/10 ring-1 ring-primary/30 sm:p-8 md:col-span-2 dark:ring-primary/40">
              <div>
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="text-lg font-medium tracking-tight">
                    Every feature
                  </span>
                  <Badge className="border-0 bg-primary px-2.5 text-primary-foreground">
                    One command
                  </Badge>
                </div>
                <Text
                  variant="sm"
                  className="font-normal text-balance text-muted-foreground dark:text-muted-foreground"
                >
                  The editor plus tables, media, whiteboards, Ask AI,
                  collaboration, comments, suggestions, versions, and the rest.
                </Text>
              </div>
              <CopyCommand command={installCommand("all")} />
            </div>
            {items.map((entry) => (
              <div
                key={entry.item}
                className={cn(
                  "relative flex min-w-0 flex-col gap-5 rounded-[18px] bg-card p-6 shadow-lg shadow-black/10 ring-1 ring-black/5 sm:p-8 dark:ring-white/10",
                  entry.highlighted &&
                    "bg-linear-to-b from-primary/8 to-card to-60% ring-primary/30 dark:ring-primary/40",
                )}
              >
                <div>
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className="text-lg font-medium tracking-tight">
                      {entry.name}
                    </span>
                    {entry.highlighted && (
                      <Badge className="border-0 bg-primary px-2.5 text-primary-foreground [box-shadow:0px_1px_8px_0px_color-mix(in_oklab,white_7%,transparent)_inset,0px_0px_4.3px_0px_color-mix(in_oklab,var(--primary)_11%,transparent)_inset,0px_0px_0px_2px_var(--primary),0px_-1px_0px_1px_color-mix(in_oklab,white_18%,transparent)_inset,0px_3px_4px_0px_color-mix(in_oklab,var(--primary)_22%,transparent)] dark:[box-shadow:0px_1px_8px_0px_color-mix(in_oklab,black_7%,transparent)_inset,0px_0px_4.3px_0px_color-mix(in_oklab,var(--primary)_11%,transparent)_inset,0px_0px_0px_2px_var(--primary),0px_-1px_0px_1px_color-mix(in_oklab,black_18%,transparent)_inset,0px_3px_4px_0px_color-mix(in_oklab,var(--primary)_22%,transparent)]">
                        Start here
                      </Badge>
                    )}
                  </div>
                  <Text
                    variant="sm"
                    className="font-normal text-balance text-muted-foreground dark:text-muted-foreground"
                  >
                    {entry.description}
                  </Text>
                </div>

                <ul role="list" className="space-y-2.5 text-sm">
                  {entry.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-3">
                      <Check
                        className="text-primary mt-0.5 size-4 shrink-0"
                        strokeWidth={2.5}
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <CopyCommand
                  command={installCommand(entry.item)}
                  className="mt-auto min-w-0"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Geometric "ribbon" backdrop: a stadium behind the heading, with a
 * diagonal band entering top-left and a wedge falling away bottom-right.
 * Built from the primary color so it follows the theme token.
 */
function RibbonBackground() {
  // Same hue, more light and chroma: brighter blue, not washed-out white.
  const bright = "oklch(from var(--primary) calc(l + 0.06) calc(c + 0.03) h)";
  const brighter = "oklch(from var(--primary) calc(l + 0.1) calc(c + 0.05) h)";
  const line = "rgb(255 255 255 / 0.32)";

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-0">
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1600 1000"
        preserveAspectRatio="xMidYMin slice"
        fill="none"
        shapeRendering="geometricPrecision"
      >
        <defs>
          {/* Primary on the left, getting brighter toward the right */}
          <linearGradient id="addons-bg" x1="0" y1="0.3" x2="1" y2="0.7">
            <stop offset="0" style={{ stopColor: "var(--primary)" }} />
            <stop offset="0.5" style={{ stopColor: "var(--primary)" }} />
            <stop offset="1" style={{ stopColor: brighter }} />
          </linearGradient>
          <linearGradient id="addons-pill" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" style={{ stopColor: "var(--primary)" }} />
            <stop offset="1" style={{ stopColor: bright }} />
          </linearGradient>
          <linearGradient id="addons-wedge" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: brighter, stopOpacity: 0.9 }} />
            <stop offset="1" style={{ stopColor: bright, stopOpacity: 0.15 }} />
          </linearGradient>
          <radialGradient id="addons-glow" cx="0.85" cy="0.3" r="0.6">
            <stop offset="0" style={{ stopColor: brighter, stopOpacity: 0.6 }} />
            <stop offset="1" style={{ stopColor: brighter, stopOpacity: 0 }} />
          </radialGradient>
        </defs>

        <rect width="1600" height="1000" fill="url(#addons-bg)" />

        {/*
          All edges are tangent to the stadium (center-left 400,210 /
          center-right 1200,210, r=140), so fills and lines meet the curve
          cleanly instead of crossing it.
        */}
        {/* Top-left facet, faint */}
        <path d="M0 0H412L0 412Z" fill="#fff" fillOpacity="0.04" />
        {/* Right column, brighter */}
        <path
          d="M1340 0H1600V1000H1340Z"
          style={{ fill: bright, fillOpacity: 0.6 }}
        />
        {/* Bottom-right wedge, brighter */}
        <path
          d="M1299 309A140 140 0 0 0 1340 210V1000H608Z"
          fill="url(#addons-wedge)"
        />

        {/* Stadium behind the heading */}
        <rect
          x="260"
          y="70"
          width="1080"
          height="280"
          rx="140"
          fill="url(#addons-pill)"
          stroke={line}
          strokeWidth="1.25"
          vectorEffect="non-scaling-stroke"
        />

        {/* Guide lines, each continuing a tangent of the stadium */}
        <g
          stroke={line}
          strokeWidth="1.25"
          strokeLinecap="round"
          shapeRendering="geometricPrecision"
        >
          <path d="M412 0L301 111" vectorEffect="non-scaling-stroke" />
          <path d="M1299 309L608 1000" vectorEffect="non-scaling-stroke" />
          <path d="M1340 210V1000" vectorEffect="non-scaling-stroke" />
        </g>

        <rect width="1600" height="1000" fill="url(#addons-glow)" />
      </svg>
      {/* Tone it down a touch in dark mode */}
      <div className="absolute inset-0 dark:bg-black/25" />
    </div>
  );
}
