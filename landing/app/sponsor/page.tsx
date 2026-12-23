import type { Metadata } from "next";
import { SponsorHero } from "@/components/Blocks/sponsor/SponsorHero";
import { SponsorWall } from "@/components/Blocks/sponsor/SponsorWall";
import { SponsorOtherWays } from "@/components/Blocks/sponsor/SponsorOtherWays";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";
import { getGithubStars } from "@/lib/github";
import { SOCIAL_IMAGE } from "@/lib/site";

const title = "Sponsor Blockcn";
const description =
  "Blockcn is free and MIT-licensed. Sponsor its development to keep the editor, its add-ons, and the docs maintained.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/sponsor" },
  openGraph: { type: "website", siteName: "Blockcn", locale: "en_US", url: "/sponsor", title, description, images: [SOCIAL_IMAGE] },
  twitter: { card: "summary_large_image", title, description, images: [SOCIAL_IMAGE] },
};

export default async function SponsorPage() {
  const stars = await getGithubStars();
  return (
    <>
      <SiteNav stars={stars} />
      <main className="brand-primary min-h-screen bg-background pt-[88px]">
        <SponsorHero />
        <SponsorWall />
        <SponsorOtherWays />
      </main>
      <SiteFooter />
    </>
  );
}
