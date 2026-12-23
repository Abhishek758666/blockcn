import { footer } from "@/lib/content"
import { AUTHOR_NAME, AUTHOR_URL, DOCS_URL, GITHUB_URL } from "@/lib/site"
import { BlockcnLogo, GitHubIcon } from "./brand"

export function SiteFooter() {
  return (
    <footer className="container-xl pt-[96px] pb-[51px]">
      <div className="grid gap-[38.5px] xl:grid-cols-[37%_1fr] xl:gap-0">
        <div>
          <BlockcnLogo />
          <p className="mt-[25.5px] max-w-[264px] text-[14.5px] leading-[25px] text-muted-foreground">{footer.tagline}</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-[32px] sm:grid-cols-[1fr_1fr_1fr_197px] sm:gap-0">
          {footer.columns.map((col) => (
            <div key={col.title}>
              <div className="text-[14px] font-medium">{col.title}</div>
              <ul className="mt-[14.5px] space-y-[14.5px] text-[14.5px]">
                {col.links.map((l) => (
                  <li key={l.href + l.label}>
                    <a
                      href={l.href}
                      {...("external" in l && l.external ? { target: "_blank", rel: "noreferrer" } : {})}
                      className="text-muted-foreground transition-colors duration-200 hover:text-foreground"
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="mt-[89.5px] flex flex-wrap items-center justify-between gap-[19px]">
        <p className="text-[13.5px] text-muted-foreground">
          {footer.copyright} · Made by{" "}
          <a href={AUTHOR_URL} target="_blank" rel="noreferrer" className="text-foreground underline decoration-brand/40 underline-offset-4">
            {AUTHOR_NAME}
          </a>
        </p>
        <div className="flex items-center gap-[28px] pr-[11px]">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="Blockcn on GitHub"
            className="text-muted-foreground transition-[color,transform] duration-200 hover:-translate-y-0.5 hover:text-foreground"
          >
            <GitHubIcon className="size-[16px]" />
          </a>
          <a
            href={DOCS_URL}
            aria-label="Blockcn documentation"
            className="text-[13.5px] text-muted-foreground transition-colors duration-200 hover:text-foreground"
          >
            Docs
          </a>
        </div>
      </div>
    </footer>
  )
}
