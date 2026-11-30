import type { Metadata } from "next";
import { SponsorHero } from "@/components/Blocks/sponsor/SponsorHero";
import { SponsorTiers } from "@/components/Blocks/sponsor/SponsorTiers";
import { SponsorImpact } from "@/components/Blocks/sponsor/SponsorImpact";
import { SponsorWall } from "@/components/Blocks/sponsor/SponsorWall";
import { SponsorOtherWays } from "@/components/Blocks/sponsor/SponsorOtherWays";

const title = "Sponsor blockcn";
const description =
  "blockcn is free and MIT-licensed. Sponsor its development to keep the editor, its add-ons, and the docs maintained.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/sponsor" },
  openGraph: { type: "website", siteName: "blockcn", url: "/sponsor", title, description },
  twitter: { card: "summary_large_image", title, description },
};

export default function SponsorPage() {
  return (
    <main className="min-h-screen bg-white dark:bg-black">
      <SponsorHero />
      {/* <SponsorTiers />
      <SponsorImpact /> */}
      <SponsorWall />
      <SponsorOtherWays />
    </main>
  );
}
