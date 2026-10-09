import { AddonsSection } from "@/components/Blocks/AddonsSection";
import { FaqSection } from "@/components/Blocks/FaqSection";
import { FeaturesSection } from "@/components/Blocks/FeatureSection";
import Hero from "@/components/Blocks/Hero";
import { HowItWorksSection } from "@/components/Blocks/HowItWorksSection";
import { LogoCarousel } from "@/components/Blocks/LogoCarousel";
import { OwnTheCodeSection } from "@/components/Blocks/OwnTheCodeSection";

export default function Home() {
  return (
    <main className="min-h-screen bg-white dark:bg-black">
      <Hero />
      <LogoCarousel />
      <FeaturesSection />
      <HowItWorksSection />
      <AddonsSection />
      <OwnTheCodeSection />
      <FaqSection />
    </main>
  );
}
