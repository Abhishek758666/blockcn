"use client";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { cn } from "@/lib/utils";
import { Github, Menu, X } from "../../editor/src/components/editor/icons";
import { DOCS_URL, GITHUB_URL } from "@/lib/site";
import Link from "next/link";
import React from "react";
import { Logo } from "./Blocks/logo";
import { MainButton } from "./ui/main-button";

// Plain links: the anchors are on the home page (so "/#…" works from /sponsor too), and the docs are a separate app.
const menuItems = [
  { name: "Features", href: "/#features" },
  { name: "Install", href: "/#how-it-works" },
  { name: "Add-ons", href: "/#addons" },
  { name: "FAQ", href: "/#faq" },
  { name: "Docs", href: DOCS_URL },
];

export const Navbar = () => {
  const [menuState, setMenuState] = React.useState(false);
  const [isScrolled, setIsScrolled] = React.useState(false);

  React.useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
  return (
    <nav
      data-state={menuState && "active"}
      className="fixed top-0 left-0 z-20 flex justify-center w-full px-2"
    >
      <div
        className={cn(
          "mt-2 w-full max-w-6xl rounded-2xl px-6 transition-all duration-300 lg:px-12",
          isScrolled &&
            "bg-background/50 max-w-3xl mt-5 border backdrop-blur-lg lg:px-6",
        )}
      >
        <div className="relative flex flex-wrap items-center justify-between gap-6 py-2 lg:gap-0 lg:py-2.5">
          <div className="flex w-full justify-between lg:w-auto">
            <Link
              href="/"
              aria-label="Blockcn home"
              className="flex items-center space-x-2"
            >
              <Logo />
              <span className="text-lg font-semibold text-gray-900 dark:text-white">
                Blockcn
              </span>
            </Link>

            <button
              onClick={() => setMenuState(!menuState)}
              aria-label={menuState == true ? "Close Menu" : "Open Menu"}
              className="relative z-20 -m-2.5 -mr-4 block cursor-pointer p-2.5 lg:hidden"
            >
              <Menu className="in-data-[state=active]:rotate-180 in-data-[state=active]:scale-0 in-data-[state=active]:opacity-0 m-auto size-6 duration-200" />
              <X className="in-data-[state=active]:rotate-0 in-data-[state=active]:scale-100 in-data-[state=active]:opacity-100 absolute inset-0 m-auto size-6 -rotate-180 scale-0 opacity-0 duration-200" />
            </button>
          </div>

          <div className="absolute inset-0 m-auto hidden size-fit lg:block">
            <ul className="flex gap-8 text-sm">
              {menuItems.map((item, index) => (
                <li key={index}>
                  <a
                    href={item.href}
                    className="text-muted-foreground hover:text-accent-foreground block duration-150"
                  >
                    <span>{item.name}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-background in-data-[state=active]:block lg:in-data-[state=active]:flex mb-6 hidden w-full flex-wrap items-center justify-end space-y-8 rounded-3xl border p-6 shadow-2xl shadow-zinc-300/20 md:flex-nowrap lg:m-0 lg:flex lg:w-fit lg:gap-6 lg:space-y-0 lg:border-transparent lg:bg-transparent lg:p-0 lg:shadow-none dark:shadow-none dark:lg:bg-transparent">
            <div className="lg:hidden">
              <ul className="space-y-6">
                {menuItems.map((item, index) => (
                  <li key={index}>
                    <a
                      href={item.href}
                      className="text-muted-foreground hover:text-accent-foreground block duration-150"
                    >
                      <span>{item.name}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex gap-4 w-full flex-col space-y-3 sm:flex-row sm:gap-3 sm:space-y-0 md:w-fit">
            <AnimatedThemeToggler />
            <button className="cursor-pointer">
              <Link
                href={GITHUB_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="Blockcn on GitHub"
                className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
              >
                <Github className="size-5 text-black dark:text-white" />
              </Link>
            </button>
              <MainButton
                size="sm"
                className="rounded-full text-sm px-3!"
                render={<a href={"/sponsor"} />}
              >
                Sponsor
              </MainButton>
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
};
