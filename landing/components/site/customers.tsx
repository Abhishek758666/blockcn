import { Logo } from "@/components/Blocks/logo"
import { customers } from "@/lib/content"
import { Reveal, SectionHeading } from "./reveal"

export function Customers() {
  const f = customers.featured
  return (
    <section id="own-the-code" className="container-xl pt-[128px]">
      <SectionHeading title={customers.title} subtitle={customers.subtitle} />

      <Reveal className="group mt-[65px] grid gap-[32px] rounded-[32px] bg-card p-[12px] xl:grid-cols-[41%_1fr] xl:gap-[39px]">
        <div className="relative flex aspect-[566/600] items-center justify-center overflow-hidden rounded-[21px] bg-ink max-xl:aspect-[16/10]">
          <div className="flex flex-col items-center gap-[18px] text-ink-foreground">
            <Logo size={72} />
            <span className="font-display text-[28px] tracking-[-0.03em]">Blockcn</span>
            <span className="text-[14px] text-[#a9a9a6]">Source in src/, not node_modules</span>
          </div>
        </div>
        <div className="flex flex-col pt-[39px] pr-[32px] pb-[32px] max-xl:px-[19px] max-xl:pt-[13px]">
          <span className="inline-flex items-center gap-[8px] text-foreground/75">
            <Logo size={19} />
            <span className="text-[19px] font-medium tracking-[-0.02em]">{f.company}</span>
          </span>
          <blockquote className="mt-[27px] max-w-[553.5px] font-display text-[29.5px] leading-[38.5px] font-medium tracking-[-0.025em] text-foreground max-md:text-[21px] max-md:leading-[29px]">
            “{f.quote}”
          </blockquote>
          <div className="mt-[28px]">
            <div className="text-[13.5px] font-medium">{f.name}</div>
            <div className="mt-[1px] text-[13.5px] text-muted-foreground">{f.role}</div>
          </div>
          <dl className="mt-auto grid grid-cols-3 gap-[19px] pt-[32px]">
            {f.metrics.map((m) => (
              <div key={m.label}>
                <dt className="font-display text-[37.5px] leading-[1] font-medium tracking-[-0.035em] max-md:text-[24px]">{m.value}</dt>
                <dd className="mt-[11px] max-w-[160px] text-[13.5px] leading-[19px] text-muted-foreground max-md:text-[11px] max-md:leading-[16px]">{m.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Reveal>

      <div className="mt-[21px] grid gap-[21px] md:grid-cols-2 lg:grid-cols-3">
        {customers.quotes.map((q, i) => (
          <Reveal
            key={q.name}
            delay={(i % 3) * 0.07}
            className="flex min-h-[244px] flex-col rounded-[25.5px] bg-card px-[32px] pt-[32px] pb-[30.5px] transition-[transform,background-color] duration-500 hover:-translate-y-1"
          >
            <p className="text-[16px] leading-[27px] text-foreground/85">“{q.quote}”</p>
            <div className="mt-auto flex items-center gap-[12px] pt-[25.5px]">
              <span className="grid size-[40px] place-items-center rounded-full bg-brand-soft text-[12px] font-medium text-brand-ink">
                {q.initials}
              </span>
              <div>
                <div className="text-[13.5px] font-medium">{q.name}</div>
                <div className="mt-[2px] text-[13.5px] text-muted-foreground">{q.role}</div>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}
