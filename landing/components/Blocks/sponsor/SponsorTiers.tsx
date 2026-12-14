"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Check } from "../../../../editor/src/components/editor/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MainButton } from "@/components/ui/main-button";
import Text from "@/components/ui/text";
import { SPONSOR_PLATFORM, SPONSOR_URL } from "@/lib/site";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

type Frequency = "monthly" | "one-time";

const tiers: {
  name: string;
  monthly: number;
  oneTime: number;
  description: string;
  perks: string[];
  highlighted?: boolean;
}[] = [
  {
    name: "Supporter",
    monthly: 5,
    oneTime: 15,
    description: "A coffee for the maintainer.",
    perks: ["A spot on the sponsor wall", "Our genuine thanks"],
  },
  {
    name: "Backer",
    monthly: 25,
    oneTime: 75,
    description: "For developers shipping Blockcn.",
    perks: [
      "Everything in Supporter",
      "Your name in the README",
      "Vote on what gets built next",
    ],
    highlighted: true,
  },
  {
    name: "Sponsor",
    monthly: 100,
    oneTime: 300,
    description: "For teams with Blockcn in production.",
    perks: [
      "Everything in Backer",
      "Small logo on this page and the README",
      "Priority on issues you open",
    ],
  },
  {
    name: "Partner",
    monthly: 500,
    oneTime: 1500,
    description: "For companies building on top of it.",
    perks: [
      "Everything in Sponsor",
      "Large logo on the landing page",
      "A monthly call about your use case",
    ],
  },
];

const frequencies: { value: Frequency; label: string }[] = [
  { value: "monthly", label: "Monthly" },
  { value: "one-time", label: "One-time" },
];

export function SponsorTiers() {
  const [frequency, setFrequency] = React.useState<Frequency>("monthly");
  const reduce = useReducedMotion() === true;

  return (
    <section
      id="tiers"
      className="relative w-full scroll-mt-24 border-x border-b -mt-2"
    >
      <motion.div
        className="border-b px-6 pt-16 pb-12 text-center"
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.5 }}
        transition={{ duration: 0.5, ease: EASE }}
      >
        <Text variant="heading2" className="mx-auto">
          Pick what feels right.
        </Text>
        <Text variant="base" className="mt-4 max-w-xl">
          Every tier helps the same way: more time on Blockcn. Checkout happens
          on {SPONSOR_PLATFORM}.
        </Text>

        <div
          role="radiogroup"
          aria-label="Billing frequency"
          className="mx-auto mt-8 inline-flex rounded-full bg-muted p-1 ring-1 ring-border"
        >
          {frequencies.map((option) => {
            const active = frequency === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setFrequency(option.value)}
                className={cn(
                  "relative cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="sponsor-frequency"
                    className="absolute inset-0 rounded-full bg-background shadow-sm ring-1 ring-border"
                    transition={{ duration: reduce ? 0 : 0.3, ease: EASE }}
                  />
                )}
                <span className="relative">{option.label}</span>
              </button>
            );
          })}
        </div>
      </motion.div>

      <div className="grid grid-cols-1 gap-4 p-6 pb-16 sm:grid-cols-2 lg:grid-cols-4">
        {tiers.map((tier, index) => {
          const amount = frequency === "monthly" ? tier.monthly : tier.oneTime;
          return (
            <motion.div
              key={tier.name}
              // Same glass bezel as the feature cards
              className={cn(
                "rounded-[22px] bg-white/60 p-1.5 shadow-[0_12px_32px_-16px] shadow-primary/25 ring-1 ring-border/70 backdrop-blur-md dark:bg-white/5 dark:ring-white/10",
                tier.highlighted && "ring-2 ring-primary/50 dark:ring-primary/50",
              )}
              initial={{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{
                duration: reduce ? 0 : 0.5,
                delay: reduce ? 0 : index * 0.08,
                ease: EASE,
              }}
            >
              <div className="flex h-full flex-col gap-6 rounded-2xl bg-card p-6 ring-1 ring-black/5 dark:ring-white/10">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-medium tracking-tight">
                      {tier.name}
                    </span>
                    {tier.highlighted && <Badge>Most popular</Badge>}
                  </div>
                  <Text
                    variant="sm"
                    className="mt-1 font-normal text-balance text-muted-foreground dark:text-muted-foreground"
                  >
                    {tier.description}
                  </Text>
                </div>

                <div className="flex items-baseline gap-1">
                  <motion.span
                    key={`${tier.name}-${frequency}`}
                    initial={{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: reduce ? 0 : 0.3, ease: EASE }}
                    className="text-4xl font-medium tracking-tighter text-gray-900 tabular-nums dark:text-white"
                  >
                    ${amount.toLocaleString("en-US")}
                  </motion.span>
                  <span className="text-sm text-muted-foreground">
                    {frequency === "monthly" ? "/ month" : "once"}
                  </span>
                </div>

                <ul role="list" className="space-y-3 text-sm">
                  {tier.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-3">
                      <Check
                        className="mt-0.5 size-4 shrink-0 text-primary"
                        strokeWidth={2.5}
                      />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto pt-2">
                  {tier.highlighted ? (
                    <MainButton
                      className="w-full rounded-full"
                      render={
                        <a href={SPONSOR_URL} target="_blank" rel="noreferrer" />
                      }
                    >
                      Become a {tier.name} <ArrowUpRight className="size-4" />
                    </MainButton>
                  ) : (
                    <Button
                      variant="outline"
                      className="h-10 w-full rounded-full text-base"
                      nativeButton={false}
                      render={
                        <a href={SPONSOR_URL} target="_blank" rel="noreferrer" />
                      }
                    >
                      Become a {tier.name} <ArrowUpRight />
                    </Button>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      <Text
        variant="sm"
        className="-mt-8 pb-12 text-center font-normal text-muted-foreground dark:text-muted-foreground"
      >
        Want a different amount? {SPONSOR_PLATFORM} lets you pick a custom one.
      </Text>
    </section>
  );
}
