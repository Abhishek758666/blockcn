import {
  ArrowUpRight,
  GitPullRequest,
  Heart,
  MessageSquareWarning,
  Share2,
  Star,
  type LucideIcon,
} from "../../../../editor/src/components/editor/icons";
import Text from "@/components/ui/text";
import { MainButton } from "@/components/ui/main-button";
import { GITHUB_URL, SITE_URL, SPONSOR_PLATFORM, SPONSOR_URL } from "@/lib/site";

const ways: { title: string; description: string; href: string; icon: LucideIcon }[] = [
  {
    title: "Star the repo",
    description: "Stars help other developers find Blockcn.",
    href: GITHUB_URL,
    icon: Star,
  },
  {
    title: "Report a bug",
    description: "A clear reproduction is worth a lot.",
    href: `${GITHUB_URL}/issues/new`,
    icon: MessageSquareWarning,
  },
  {
    title: "Contribute",
    description: "Pick up an issue or send a new block.",
    href: `${GITHUB_URL}/blob/main/CONTRIBUTING.md`,
    icon: GitPullRequest,
  },
  {
    title: "Spread the word",
    description: "Post what you built with it.",
    href: `https://x.com/intent/post?text=${encodeURIComponent(
      `I'm using Blockcn, a Notion-style block editor for shadcn/ui → ${SITE_URL}`,
    )}`,
    icon: Share2,
  },
];

export function SponsorOtherWays() {
  return (
    <section id="other-ways" className="relative w-full scroll-mt-24 border-x border-b">
      <div className="border-b px-6 pt-16 pb-12 text-center">
        <Text variant="heading2" className="mx-auto">
          Other ways to help
        </Text>
        <Text variant="base" className="mt-4 max-w-xl">
          Not every contribution is money. These help just as much.
        </Text>
      </div>

      <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 lg:grid-cols-4">
        {ways.map(({ title, description, href, icon: Icon }) => (
          <a
            key={title}
            href={href}
            target="_blank"
            rel="noreferrer"
            className="group flex flex-col gap-3 bg-white p-6 transition-colors hover:bg-muted/40 dark:bg-black"
          >
            <Icon className="size-5 text-primary transition-transform group-hover:-translate-y-0.5" />
            <div>
              <div className="font-medium tracking-tight">{title}</div>
              <Text
                variant="sm"
                className="mt-1 font-normal text-muted-foreground dark:text-muted-foreground"
              >
                {description}
              </Text>
            </div>
          </a>
        ))}
      </div>

      <div className="flex flex-col items-center gap-4 border-t px-6 py-16 text-center">
        <Text variant="heading2" className="mx-auto">
          Ready to back Blockcn?
        </Text>
        <Text variant="base" className="max-w-md">
          Any amount helps. Pay in a minute on {SPONSOR_PLATFORM}, one-time or
          as often as you like.
        </Text>
        <MainButton
          className="rounded-full"
          render={<a href={SPONSOR_URL} target="_blank" rel="noreferrer" />}
        >
          <Heart className="size-4 fill-current" />
          Support on {SPONSOR_PLATFORM}
          <ArrowUpRight className="size-4" />
        </MainButton>
      </div>
    </section>
  );
}
