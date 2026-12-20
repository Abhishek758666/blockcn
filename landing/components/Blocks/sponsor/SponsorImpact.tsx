import { BookOpen, Bug, Blocks, Server, type LucideIcon } from "../../../../editor/src/components/editor/icons";
import { Badge } from "@/components/ui/badge";
import { FlutedBackground } from "@/components/ui/fluted-background";
import Text from "@/components/ui/text";

const uses: { title: string; description: string; icon: LucideIcon }[] = [
  {
    title: "New blocks and add-ons",
    description:
      "More block types, better tables, and the add-ons sponsors vote for.",
    icon: Blocks,
  },
  {
    title: "Fixes and upkeep",
    description:
      "Keeping pace with Tiptap, shadcn/ui, React, and Tailwind releases so installs keep working.",
    icon: Bug,
  },
  {
    title: "Docs and examples",
    description:
      "Guides, recipes, and framework examples that answer questions before they become issues.",
    icon: BookOpen,
  },
  {
    title: "Hosting",
    description:
      "The playground, the registry, and the collaboration demo server stay online and free.",
    icon: Server,
  },
];

export function SponsorImpact() {
  return (
    <section className="relative isolate w-full overflow-hidden border-x border-b">
      <FlutedBackground variant="hanging" animated wave="left" />
      <div className="relative z-10 container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <Badge
            variant="outline"
            className="mb-4 border-white/40 bg-white/10 text-white backdrop-blur"
          >
            Where it goes
          </Badge>
          <Text variant="heading2" className="mx-auto text-white">
            Every dollar buys time on Blockcn
          </Text>
          <Text variant="base" className="text-white/80 dark:text-white/75">
            Sponsorship turns spare-time maintenance into focused work. Here is
            what that time is spent on.
          </Text>
        </div>

        {/* Same glass bezel as the add-ons grid */}
        <div className="mx-auto max-w-5xl rounded-[22px] bg-white/20 p-2 ring-1 ring-white/40 backdrop-blur-md dark:bg-white/5 dark:ring-white/10">
          <div className="grid gap-px overflow-hidden rounded-2xl bg-border shadow-2xl shadow-black/20 ring-1 ring-black/5 md:grid-cols-2 dark:ring-white/10">
            {uses.map(({ title, description, icon: Icon }) => (
              <div key={title} className="flex gap-4 bg-card p-8">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
                  <Icon className="size-5" />
                </div>
                <div>
                  <div className="text-lg font-medium tracking-tight">
                    {title}
                  </div>
                  <Text
                    variant="sm"
                    className="mt-1 font-normal text-balance text-muted-foreground dark:text-muted-foreground"
                  >
                    {description}
                  </Text>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
