"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";
import { GripIcon } from "@/components/landing/icons";
import { ThemeToggle } from "@/components/landing/theme-toggle";

const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#own-the-code", label: "Own the code" },
];

export function Header() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full transition-all duration-300",
        scrolled ? "border-b border-border bg-background/80 backdrop-blur-md" : "border-b border-transparent"
      )}
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5 sm:px-8">
        <a href="#top" className="group flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-md bg-brand text-brand-foreground transition-transform group-hover:-rotate-6">
            <GripIcon className="size-4" />
          </span>
          <span className="font-mono text-sm font-medium tracking-tight lowercase">blockcn</span>
        </a>

        <nav className="hidden items-center gap-7 md:flex">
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

        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          <a
            href="#demo"
            className="hidden h-8 items-center rounded-lg bg-brand px-3.5 text-sm font-medium text-brand-foreground transition-all hover:bg-brand/90 active:translate-y-px sm:inline-flex"
          >
            See it edit
          </a>
        </div>
      </div>
    </header>
  );
}
