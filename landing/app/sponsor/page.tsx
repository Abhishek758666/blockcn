import type { Metadata } from "next";
import { SponsorHero } from "@/components/Blocks/sponsor/SponsorHero";
import { SponsorWall } from "@/components/Blocks/sponsor/SponsorWall";
import { SponsorOtherWays } from "@/components/Blocks/sponsor/SponsorOtherWays";

const image = { url: "/og.png", width: 1200, height: 630, alt: "Blockcn editor with AI, whiteboard and collaboration" };
const title = "Sponsor Blockcn";
const description =
  "Blockcn is free and MIT-licensed. Sponsor its development to keep the editor, its add-ons, and the docs maintained.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/sponsor" },
  openGraph: { type: "website", siteName: "Blockcn", locale: "en_US", url: "/sponsor", title, description, images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image] },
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
