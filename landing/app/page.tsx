import { Cta } from "@/components/site/cta"
import { Customers } from "@/components/site/customers"
import { Faq } from "@/components/site/faq"
import { Features } from "@/components/site/features"
import { Hero } from "@/components/site/hero"
import { HowItWorks } from "@/components/site/how-it-works"
import { Integrations } from "@/components/site/integrations"
import { LogoStrip } from "@/components/site/logo-strip"
import { SiteFooter } from "@/components/site/site-footer"
import { SiteNav } from "@/components/site/site-nav"
import { Stats } from "@/components/site/stats"
import { faqAnswerText, faqItems } from "@/lib/faq"
import { getGithubStars } from "@/lib/github"

const faqLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqItems.map((item) => ({
    "@type": "Question",
    name: item.title,
    acceptedAnswer: { "@type": "Answer", text: faqAnswerText(item.content) },
  })),
}

export default async function Home() {
  const stars = await getGithubStars()
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd).replace(/</g, "\\u003c") }}
      />
      <SiteNav stars={stars} />
      <main>
        <Hero />
        <LogoStrip />
        <Features />
        <HowItWorks />
        <Integrations />
        <Stats />
        {/* <Customers /> */}
        <Faq />
        <Cta />
      </main>
      <SiteFooter />
    </>
  )
}
