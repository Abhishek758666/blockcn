"use client";

import dynamic from "next/dynamic";
import { Badge } from "@/components/ui/badge";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import { motion, type Variants } from "motion/react";
import Text from "../ui/text";
import { Button } from "../ui/button";
import { ArrowRight, Layers2 } from "lucide-react";
import { ScrollArea } from "../ui/scroll-area";

const HeroEditor = dynamic(
  () => import("@/components/hero-editor").then((mod) => mod.HeroEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[20rem] items-center justify-center text-sm text-muted-foreground">
        Loading editor…
      </div>
    ),
  },
);

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.15,
      delayChildren: 0.1,
    },
  },
};

const Hero = () => {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      className="border-x border-b z-10 relative px-6"
      animate="visible"
    >
      <div
        className="absolute h-screen inset-0 z-0 dark:hidden"
        style={{
          backgroundImage: `
              linear-gradient(to right, rgba(229,231,235,0.8) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(229,231,235,0.8) 1px, transparent 1px),
              radial-gradient(circle 500px at 20% 100%, rgba(139,92,246,0.3), transparent),
              radial-gradient(circle 500px at 100% 80%, rgba(59,130,246,0.3), transparent)
            `,
          // backgroundSize: "48px 48px, 48px 48px, 100% 100%, 100% 100%",
        }}
      />

      <div
        className="absolute inset-0 z-0 h-screen hidden dark:block"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(75,85,99,0.22) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(75,85,99,0.22) 1px, transparent 1px),
            radial-gradient(circle 500px at 20% 100%, rgba(124,58,237,0.18), transparent),
            radial-gradient(circle 500px at 100% 80%, rgba(37,99,235,0.18), transparent)
          `,
          // backgroundSize: "48px 48px, 48px 48px, 100% 100%, 100% 100%",
        }}
      />

      <div className="relative border-x  pt-48 z-10 flex justify-center flex-col items-center">
        <div className="flex items-center justify-center">
          <Badge
            className="h-auto text-sm font-medium px-3 py-1"
            variant={"outline"}
          >
          <Layers2 fill="#1b1b1b" />
            Now with Ask AI and live collaboration
          </Badge>
        </div>

        <div className="text-center mt-8">
          <Text variant="heading">
            A Notion-style block editor you own the code for.
          </Text>
          <Text variant="base">
            Blocks, tables, media, whiteboards, AI, and real-time collaboration
            installed directly into your repo with one shadcn command. No SDK.
            No lock-in.
          </Text>
        </div>

        <div className="my-6 mb-12 flex w-full max-w-xl flex-col items-center justify-center gap-3 sm:flex-row">
          <Button variant={"outline"} className={"h-11 rounded-full px-6"}>
            View Docs <ArrowRight/>
          </Button>
          <ShimmerButton
            className="shrink-0"
            onClick={() =>
              document
                .getElementById("how-it-works")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            Playground
          </ShimmerButton>


        </div>

        <ScrollArea
          id="demo"
          className="relative h-[600px] border bg-card rounded-2xl"
        >
          <HeroEditor />
        </ScrollArea>
      </div>
    </motion.div>
  );
};

export default Hero;
