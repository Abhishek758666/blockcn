import { GripIcon } from "@/components/landing/icons";

const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#own-the-code", label: "Own the code" },
];

export function Footer() {
  return (
    <footer className="border-t border-border py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-5 sm:flex-row sm:justify-between sm:px-8">
        <div className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-md bg-brand text-brand-foreground">
            <GripIcon className="size-3.5" />
          </span>
          <span className="font-mono text-sm lowercase text-muted-foreground">blockcn</span>
        </div>

        <nav className="flex items-center gap-6">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <p className="font-mono text-xs text-muted-foreground">MIT Licensed</p>
      </div>
    </footer>
  );
}
