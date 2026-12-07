import { Plus } from "../../../../editor/src/components/editor/icons";
import Text from "@/components/ui/text";
import { SPONSOR_URL } from "@/lib/site";

/**
 * Sponsors shown on the wall. Add entries as people sponsor; empty slots invite the next one.
 * `logo` is a path under public/ (or an absolute URL); without one the name is shown.
 */
const sponsors: { name: string; href: string; logo?: string }[] = [];

const SLOT_COUNT = 8;

export function SponsorWall() {
  const empty = Math.max(SLOT_COUNT - sponsors.length, 0);

  return (
    <section className="relative w-full border-x border-b">
      <div className="border-b px-6 pt-16 pb-12 text-center">
        <Text variant="heading2" className="mx-auto">
          Backed by
        </Text>
        <Text variant="base" className="mt-4 max-w-xl">
          {sponsors.length === 0
            ? "No sponsors yet. The first spot on this wall is yours."
            : "The people and teams keeping Blockcn free. Thank you."}
        </Text>
      </div>

      <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
        {sponsors.map((sponsor) => (
          <a
            key={sponsor.name}
            href={sponsor.href}
            target="_blank"
            rel="noreferrer"
            className="flex h-28 items-center justify-center bg-white px-6 text-lg font-medium tracking-tight text-gray-900 transition-colors hover:bg-muted/50 dark:bg-black dark:text-white"
          >
            {sponsor.logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- logos come from anywhere; no need for next/image here
              <img
                src={sponsor.logo}
                alt={sponsor.name}
                className="max-h-10 max-w-full object-contain dark:invert"
              />
            ) : (
              sponsor.name
            )}
          </a>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <a
            key={i}
            href={SPONSOR_URL}
            target="_blank"
            rel="noreferrer"
            className="group flex h-28 flex-col items-center justify-center gap-2 bg-white text-sm text-muted-foreground transition-colors hover:text-primary dark:bg-black"
          >
            <span className="flex size-8 items-center justify-center rounded-full border border-dashed border-border transition-colors group-hover:border-primary/60 group-hover:bg-primary/5">
              <Plus className="size-4" />
            </span>
            Your logo here
          </a>
        ))}
      </div>
    </section>
  );
}
