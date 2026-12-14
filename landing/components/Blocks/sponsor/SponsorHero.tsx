"use client";

import { motion, type Variants } from "motion/react";
import { ArrowDown, ArrowUpRight, Heart } from "../../../../editor/src/components/editor/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MainButton } from "@/components/ui/main-button";
import { FlutedBackground } from "@/components/ui/fluted-background";
import Text from "@/components/ui/text";
import { GITHUB_URL, SPONSOR_PLATFORM, SPONSOR_URL } from "@/lib/site";

const EASE = [0.22, 1, 0.36, 1] as const;

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.12, delayChildren: 0.1 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

const stats = [
  { value: "MIT", label: "Licensed, forever" },
  { value: "$0", label: "To install any block" },
  { value: "100%", label: "Of the source in your repo" },
];

export function SponsorHero() {
  return (
    <motion.section
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="relative z-10 overflow-hidden rounded-b-2xl border-b px-6"
    >
      <FlutedBackground animated />
      <div className="relative isolate overflow-hidden px-4 pt-44 pb-20 sm:px-10">
        <div className="relative z-10 flex flex-col items-center">
          <motion.div variants={itemVariants}>
            <Badge
              variant="outline"
              className="h-auto gap-1.5 bg-background/70 px-3 py-1 text-sm font-medium backdrop-blur"
            >
              <Heart className="fill-primary text-primary" />
              Sponsor open source
            </Badge>
          </motion.div>

          <motion.div variants={itemVariants} className="mt-8 text-center">
            <Text variant="heading" className="mx-auto">
              Free to install.
              <br />
              <span className="text-muted-foreground">
                Funded by people like you.
              </span>
            </Text>
          </motion.div>

          <motion.div variants={itemVariants}>
            <Text variant="base" className="text-center">
              Blockcn has no paid tier and no cloud upsell. Sponsorships pay for
              the time that goes into new blocks, bug fixes, docs, and keeping
              the playground online.
            </Text>
          </motion.div>

          <motion.div
            variants={itemVariants}
            className="mt-8 flex w-full flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <Button
              variant="outline"
              className="h-10 rounded-full bg-background/70 px-6 text-base backdrop-blur"
              nativeButton={false}
              render={<a href="#other-ways" />}
            >
              Other ways to help <ArrowDown />
            </Button>
            <MainButton
              className="shrink-0 rounded-full"
              render={<a href={SPONSOR_URL} target="_blank" rel="noreferrer" />}
            >
              <Heart className="size-4 fill-current" />
              Support on {SPONSOR_PLATFORM}
              <ArrowUpRight className="size-4" />
            </MainButton>
          </motion.div>

          {/* Same glass bezel as the landing hero */}
          <motion.div
            variants={itemVariants}
            className="mt-16 w-full max-w-3xl rounded-[22px] bg-white/20 p-2 ring-1 ring-white/40 backdrop-blur-md dark:bg-white/5 dark:ring-white/10"
          >
            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl bg-border shadow-2xl shadow-black/20 ring-1 ring-black/5 sm:grid-cols-3 dark:ring-white/10">
              {stats.map((stat) => (
                <div key={stat.label} className="bg-card px-6 py-6 text-center">
                  <div className="text-3xl font-medium tracking-tighter text-gray-900 dark:text-white">
                    {stat.value}
                  </div>
                  <div className="mt-1 text-sm text-muted-foreground">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.p
            variants={itemVariants}
            className="mt-6 text-sm text-white/80"
          >
            Prefer code to cash?{" "}
            <a
              href={`${GITHUB_URL}/blob/main/CONTRIBUTING.md`}
              className="underline underline-offset-4 hover:text-white"
            >
              Contributions are sponsorship too.
            </a>
          </motion.p>
        </div>
      </div>
    </motion.section>
  );
}
