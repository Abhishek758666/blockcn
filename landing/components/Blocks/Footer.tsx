import { REGISTRY_URL } from "@/lib/registry";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Github, Heart } from "lucide-react";
import { Logo } from "./logo";
import {
  AUTHOR_NAME,
  AUTHOR_URL,
  DOCS_URL,
  GITHUB_URL,
  SPONSOR_PLATFORM,
  SPONSOR_URL,
} from "@/lib/site";

const linkClass =
  "group inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground";

const iconButtonClass =
  "inline-flex size-9 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-xs transition-colors hover:border-primary/40 hover:text-primary";

type FooterLink = { href: string; label: string; external?: boolean };

const columns: { title: string; links: FooterLink[] }[] = [
  {
    title: "Product",
    links: [
      { href: "/#features", label: "Features" },
      { href: "/#addons", label: "Add-ons" },
      { href: "/#faq", label: "FAQ" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: DOCS_URL, label: "Docs", external: true },
      { href: GITHUB_URL, label: "GitHub", external: true },
      {
        href: `${GITHUB_URL}/blob/main/CHANGELOG.md`,
        label: "Changelog",
        external: true,
      },
    ],
  },
  {
    title: "Registry",
    links: [
      { item: "registry", label: "Registry index" },
      { item: "editor-shell", label: "Editor" },
      { item: "table-toolbar", label: "Tables" },
      { item: "ai-menu", label: "Ask AI" },
      { item: "collaboration", label: "Collaboration" },
    ].map(({ item, label }) => ({
      href: `${REGISTRY_URL}/${item}.json`,
      label,
      external: true,
    })),
  },
  {
    title: "Support",
    links: [
      { href: "/sponsor", label: "Sponsor" },
      { href: SPONSOR_URL, label: SPONSOR_PLATFORM, external: true },
      { href: GITHUB_URL, label: "Star on GitHub", external: true },
    ],
  },
];

function FooterAnchor({ href, label, external }: FooterLink) {
  if (!external) {
    return (
      <Link href={href} className={linkClass}>
        {label}
      </Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noreferrer" className={linkClass}>
      {label}
      <ArrowUpRight className="size-3 opacity-0 transition-opacity group-hover:opacity-100" />
    </a>
  );
}

export const Footer = () => {
  return (
    <footer className="relative w-full overflow-hidden border-x">
      {/* Sponsor call-out */}
      <div className="px-4 pt-10 sm:px-6 md:px-10 md:pt-16">
        <div className="relative isolate overflow-hidden rounded-3xl bg-primary px-6 py-8 text-primary-foreground sm:px-10 sm:py-10">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-24 -top-24 -z-10 size-72 rounded-full bg-white/15 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-[18%] -z-10 w-px rotate-[35deg] bg-white/20"
          />
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl">
              <p className="flex items-center gap-2 text-sm font-medium text-white/80">
               Open source, MIT licensed
              </p>
              <h3 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                Keep blockcn free for everyone
              </h3>
              <p className="mt-2 text-sm text-white/80 sm:text-base">
                Sponsorships pay for new blocks, docs, and the time to fix your
                issues fast.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="/sponsor"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-primary shadow-lg shadow-black/10 transition-transform hover:-translate-y-0.5"
              >
                <Heart className="size-4 fill-current" />
                Become a sponsor
              </a>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium text-white ring-1 ring-white/40 transition-colors hover:bg-white/10"
              >
                <Github className="size-4" />
                Star on GitHub
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Brand + links */}
      <div className="grid grid-cols-1 gap-12 px-6 py-14 md:grid-cols-12 md:px-10 md:py-16">
        <div className="md:col-span-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2"
            aria-label="blockcn home"
          >
            <Logo size={28} />
            <span className="text-xl font-semibold tracking-tight text-foreground">
              blockcn
            </span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
            A Notion-style block editor for shadcn/ui — installed into your
            repo, not your node_modules.
          </p>
          <div className="mt-6 flex items-center gap-2">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className={iconButtonClass}
              aria-label="GitHub"
            >
              <Github className="size-4" />
            </a>
            <a href={DOCS_URL} className={iconButtonClass} aria-label="Documentation">
              <BookOpen className="size-4" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-10 sm:grid-cols-4 md:col-span-8">
          {columns.map((column) => (
            <div key={column.title}>
              <h4 className="mb-4 text-xs font-semibold uppercase tracking-wider text-foreground/70">
                {column.title}
              </h4>
              <ul className="space-y-3">
                {column.links.map((link) => (
                  <li key={link.href + link.label}>
                    <FooterAnchor {...link} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom bar */}
      <div className="flex flex-col gap-3 border-t px-6 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between md:px-10">
        <p>
          © {new Date().getFullYear()} blockcn · MIT License · Built with Tiptap
          and shadcn/ui
        </p>
        <p className="inline-flex items-center gap-1.5">
          Made with <Heart className="size-3.5 fill-primary text-primary" /> by
          <a
            href={AUTHOR_URL}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-foreground underline decoration-primary/40 underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"
          >
            {AUTHOR_NAME}
          </a>
        </p>
      </div>

      {/* Wordmark */}
      <div
        aria-hidden
        className="pointer-events-none select-none border-t px-6 pt-6 text-center leading-[0.8] md:px-10"
      >
        <span className="block bg-linear-to-b from-primary/25 via-primary/10 to-transparent bg-clip-text text-[clamp(4.5rem,20vw,15rem)] font-bold tracking-tighter text-transparent">
          Blockcn
        </span>
      </div>
    </footer>
  );
};
