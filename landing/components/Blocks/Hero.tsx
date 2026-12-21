"use client";

import dynamic from "next/dynamic";
import { Badge } from "@/components/ui/badge";
import { motion, type Variants } from "motion/react";
import Text from "../ui/text";
import { Button } from "../ui/button";
import { ArrowRight, Layers2 } from "../../../editor/src/components/editor/icons";
import { MainButton } from "../ui/main-button";
import { FlutedBackground } from "../ui/fluted-background";
import { DOCS_URL } from "@/lib/site";

const HeroEditor = dynamic(
  () => import("@/components/hero-editor").then((mod) => mod.HeroEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center text-sm text-muted-foreground">
        <p>Loading the Blockcn editor demo…</p>
        <p>
          Try slash commands, tables, media, and a whiteboard in this Notion-style
          block editor for shadcn/ui.
        </p>
      </div>
    ),
  },
);

const EASE = [0.22, 1, 0.36, 1] as const;

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.1,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

const Hero = () => {
  return (
    <motion.section
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="relative z-10  border-b rounded-b-2xl overflow-hidden px-6"
    >
          <FlutedBackground animated />
        <div className="relative isolate overflow-hidden px-4 pt-44 pb-16 sm:px-10">

          <div className="relative z-10 space-y-8 flex flex-col items-center">
            <motion.div variants={itemVariants}>
              <Badge
                variant="outline"
                className="h-auto gap-1.5 bg-background/70 px-3 py-1 text-sm font-medium backdrop-blur"
              >
                <Layers2 className="text-primary" />
                Now with Ask AI and live collaboration
              </Badge>
            </motion.div>

            <motion.div variants={itemVariants} className=" text-center">
              <Text variant="heading" className="mx-auto">
                Blockcn: a Notion-style block editor
                <br />
                <span className="text-muted-foreground">
                  for shadcn/ui. Your code, your control.
                </span>
              </Text>
            </motion.div>

            <motion.div variants={itemVariants}>
              <Text variant="base" className="text-center">
                A React block editor built on Tiptap. Blocks, tables, media,
                whiteboards, AI, and real-time collaboration install into your
                repo with one shadcn command. No SDK. No lock-in.
              </Text>
            </motion.div>

            <motion.div
              variants={itemVariants}
              className=" flex w-full flex-col items-center justify-center gap-3 sm:flex-row"
            >
              <Button
                variant="outline"
                className="h-10 rounded-full bg-background/70 px-6 text-base backdrop-blur"
                nativeButton={false}
                render={<a href={DOCS_URL} />}
              >
                View Docs <ArrowRight />
              </Button>
              <MainButton
                className="shrink-0 rounded-full"
                render={<a href={"https://playground.blockcn.dev"} target="_blank" rel="noopener noreferrer" />}
              >
                Playground
              </MainButton>
            </motion.div>

            {/* Glass bezel so the editor reads as a framed product shot on the blue */}
            <motion.div
              variants={itemVariants}
              className="mt-16 w-full rounded-[22px] bg-white/20 p-2 ring-1 ring-white/40 backdrop-blur-md dark:bg-white/5 dark:ring-white/10"
            >
              {/* Fixed-height window: the editor fills it exactly and never scrolls */}
              <div
                id="demo"
                className="relative flex h-[600px] w-full scroll-mt-24 flex-col overflow-hidden rounded-2xl bg-card shadow-2xl shadow-black/20 ring-1 ring-black/5 dark:ring-white/10"
              >
                <HeroEditor />
              </div>
            </motion.div>
          </div>
        </div>
    </motion.section>
  );
};

export default Hero;
