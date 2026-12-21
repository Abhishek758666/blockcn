import { faqItems } from "@/lib/faq";
import { DOCS_ORIGIN, DOCS_URL, GITHUB_URL } from "@/lib/site";
import Text from "../ui/text";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-24 relative border-b border-x w-full">

      <div className="px-6 pb-10 pt-16 border-b text-center sm:pt-20">
        <Text variant="heading2" className="mx-auto">
          Blockcn FAQ
        </Text>
        <Text
          variant="base"
          className="mt-3 max-w-md"
        >
          Answers to common questions about the Blockcn editor. Anything
          else? Read the{" "}
          <a href={DOCS_URL} className="underline underline-offset-4">
            docs
          </a>
          , compare it with{" "}
          <a href={`${DOCS_ORIGIN}/docs/comparison`} className="underline underline-offset-4">
            BlockNote, Novel, and Plate
          </a>
          , or{" "}
          <a href={`${GITHUB_URL}/issues`} className="underline underline-offset-4">
            open an issue on GitHub
          </a>
          .
        </Text>
      </div>


      <div className="px-6 py-10 sm:py-12">
        <Accordion className="mx-auto w-full max-w-3xl gap-3">
          {faqItems.map((item) => (
            <AccordionItem
              key={item.title}
              value={item.title}
              className="rounded-lg border border-gray-200 bg-white px-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] not-last:border-b dark:border-white/10 dark:bg-neutral-900"
            >
              <AccordionTrigger className="items-center py-3.5 text-[15px] font-medium text-gray-900 hover:no-underline dark:text-gray-100 **:data-[slot=accordion-trigger-icon]:text-gray-400">
                {item.title}
              </AccordionTrigger>
              <AccordionContent className="pb-4 text-sm leading-6 text-gray-500 dark:text-gray-400">
                {item.content}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
