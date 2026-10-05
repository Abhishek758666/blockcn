import { FinalCta } from "@/components/landing/final-cta";
import { Features } from "@/components/landing/features";
import { Footer } from "@/components/landing/footer";
import { Header } from "@/components/landing/header";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { OwnTheCode } from "@/components/landing/own-the-code";
import { TechStrip } from "@/components/landing/tech-strip";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <Header />
      <main className="flex-1">
        <Hero />
        <TechStrip />
        <Features />
        <HowItWorks />
        <OwnTheCode />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
