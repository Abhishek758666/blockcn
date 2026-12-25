import { PromptButton } from '@/components/prompt-button';
import { guidePrompt } from '@/lib/agent-prompts';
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
import { socialImage, getPageMarkdownUrl, gitConfig, siteUrl } from '@/lib/shared';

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
    image: `${siteUrl}${socialImage.url}`,
    inLanguage: 'en',
    isPartOf: { '@type': 'WebSite', name: 'Blockcn docs', url: `${siteUrl}/docs` },
    about: { '@type': 'SoftwareSourceCode', name: 'Blockcn', codeRepository: `https://github.com/${gitConfig.user}/${gitConfig.repo}` },
  };

  const installer = page.slugs.length === 0;
  // The interactive installer headings are outside the MDX heading index.
  const toc = installer ? [
    { title: 'Editor setup', url: '#editor-setup', depth: 2 },
    { title: 'Install with a coding agent', url: '#agent-install', depth: 2 },
    { title: 'Install manually', url: '#manual-install', depth: 2 },
    ...page.data.toc,
  ] : page.data.toc;
  const showToc = toc.length > 1;

  return (
    <DocsPage
      toc={toc}
      full={page.data.full}
      tableOfContent={{ enabled: showToc }}
      tableOfContentPopover={{ enabled: showToc }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <header className={installer ? 'flex flex-col gap-4' : 'space-y-1.5'}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <DocsTitle className={installer ? undefined : 'text-2xl tracking-tight'}>{page.data.title}</DocsTitle>
          {!installer && (
            <PromptButton prompt={guidePrompt(
              page.slugs.join('/'), page.data.title, page.data.description ?? '', siteUrl + page.url + '.md',
            )} />
          )}
        </div>
        <DocsDescription className={installer ? 'mb-0' : 'mb-0 text-sm leading-6'}>
          {page.data.description}
        </DocsDescription>
      </header>
      <DocsBody className={installer ? undefined : 'bc-guide'}>
        <MDX
          components={getMDXComponents({
            // this allows you to link to other pages with relative file paths
            a: createRelativeLink(source, page),
          })}
        />
      </DocsBody>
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
      images: [socialImage],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${page.data.title} · Blockcn docs`,
      description: page.data.description,
      images: [socialImage],
    },
  };
}
