import { AddonsSection } from "@/components/Blocks/AddonsSection";
import { FaqSection } from "@/components/Blocks/FaqSection";
import { FeaturesSection } from "@/components/Blocks/FeatureSection";
import Hero from "@/components/Blocks/Hero";
import { LogoSection } from "@/components/Blocks/LogoSection";

export default function Home() {
  return (
    <main className="min-h-screen bg-white dark:bg-black">
      <Hero />
      <FeaturesSection />
      <LogoSection />
      <AddonsSection />
      <FaqSection />
    </main>
  );
}
