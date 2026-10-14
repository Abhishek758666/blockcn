import { AddonsSection } from "@/components/Blocks/AddonsSection";
import { FaqSection } from "@/components/Blocks/FaqSection";
import { FeaturesSection } from "@/components/Blocks/FeatureSection";
import Hero from "@/components/Blocks/Hero";
import { HowItWorksSection } from "@/components/Blocks/HowItWorksSection";
import { LogoSection } from "@/components/Blocks/LogoSection";
import { OwnTheCodeSection } from "@/components/Blocks/OwnTheCodeSection";

export default function Home() {
  return (
    <main className="min-h-screen bg-white dark:bg-black">
      <Hero />
      <FeaturesSection />
      <HowItWorksSection />
      <AddonsSection />
      <LogoSection />
      <OwnTheCodeSection />
      <FaqSection />
    </main>
  );
}
