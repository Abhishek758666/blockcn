import { AddonsSection } from "@/components/Blocks/AddonsSection";
import { FaqSection } from "@/components/Blocks/FaqSection";
import { FeaturesSection } from "@/components/Blocks/FeatureSection";
import Hero from "@/components/Blocks/Hero";
import { HowItWorksSection } from "@/components/Blocks/HowItWorksSection";
import { LogoSection } from "@/components/Blocks/LogoSection";
import { OwnTheCodeSection } from "@/components/Blocks/OwnTheCodeSection";
import { faqAnswerText, faqItems } from "@/lib/faq";

const faqLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqItems.map((item) => ({
    "@type": "Question",
    name: item.title,
    acceptedAnswer: { "@type": "Answer", text: faqAnswerText(item.content) },
  })),
};

export default function Home() {
  return (
    <main className="min-h-screen bg-white dark:bg-black">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd).replace(/</g, "\\u003c") }}
      />
      <Hero />
      <FeaturesSection />
      <HowItWorksSection />
      <LogoSection />
      <OwnTheCodeSection />
      <AddonsSection />
      <FaqSection />
    </main>
  );
}
