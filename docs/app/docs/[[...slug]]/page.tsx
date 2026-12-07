import { source } from '@/lib/source';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/docs/page';
import { notFound } from 'next/navigation';
import { getMDXComponents } from '@/components/mdx';
import type { Metadata } from 'next';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import { getPageImageUrl, getPageMarkdownUrl, gitConfig, siteUrl } from '@/lib/shared';

// Quiet page actions: no fill or outline until hovered.
const subtleButton =
  'h-8 rounded-lg border-transparent bg-transparent px-2.5 text-[0.8125rem] font-normal text-fd-muted-foreground hover:bg-fd-accent/70 hover:text-fd-foreground data-[popup-open]:bg-fd-accent/70';

export default async function Page(props: PageProps<'/docs/[[...slug]]'>) {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  const MDX = page.data.body;
  const markdownUrl = getPageMarkdownUrl(page).url;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: page.data.title,
    description: page.data.description,
    url: `${siteUrl}${page.url}`,
    image: `${siteUrl}${getPageImageUrl(page).url}`,
    inLanguage: 'en',
    isPartOf: { '@type': 'WebSite', name: 'Blockcn docs', url: `${siteUrl}/docs` },
    about: { '@type': 'SoftwareSourceCode', name: 'Blockcn', codeRepository: `https://github.com/${gitConfig.user}/${gitConfig.repo}` },
  };

  return (
    <DocsPage toc={page.data.toc} full={page.data.full}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <p className="not-prose inline-flex w-fit items-center gap-2 rounded-full border border-fd-border/70 bg-fd-card px-3 py-1 text-xs text-fd-muted-foreground shadow-[inset_0_-6px_16px_-10px_rgb(0_0_0/0.08)]">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-fd-primary" />
        <span>
          <span className="font-medium text-fd-foreground">Coming soon.</span> The editor is still in development, so it
          cannot be installed yet.
        </span>
      </p>
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription className="mb-0">{page.data.description}</DocsDescription>
      <div className="border-b border-fd-border/70 pb-6">
        <div className="flex flex-row gap-1 items-center -ms-2.5">
          <MarkdownCopyButton markdownUrl={markdownUrl} className={subtleButton} />
          <ViewOptionsPopover
            className={subtleButton}
            markdownUrl={markdownUrl}
            githubUrl={`https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/docs/content/docs/${page.path}`}
          />
        </div>
      </div>
      <DocsBody>
        <MDX
          components={getMDXComponents({
            // this allows you to link to other pages with relative file paths
            a: createRelativeLink(source, page),
          })}
        />
      </DocsBody>
    </DocsPage>
  );
}

export async function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata(props: PageProps<'/docs/[[...slug]]'>): Promise<Metadata> {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  const image = {
    url: getPageImageUrl(page).url,
    width: 1200,
    height: 630,
    alt: `${page.data.title} · Blockcn docs`,
  };

  // openGraph and twitter replace the layout's objects (metadata merges shallowly), so repeat the shared fields.
  return {
    title: page.data.title,
    description: page.data.description,
    alternates: { canonical: page.url },
    openGraph: {
      type: 'article',
      siteName: 'Blockcn docs',
      locale: 'en_US',
      url: page.url,
      title: `${page.data.title} · Blockcn docs`,
      description: page.data.description,
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${page.data.title} · Blockcn docs`,
      description: page.data.description,
      images: [image],
    },
  };
}
