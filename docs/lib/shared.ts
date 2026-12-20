import { createGetUrl } from 'fumadocs-core/source';

export const appName = 'Blockcn';

/** This site's public address, for absolute URLs in metadata (social cards). */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://docs.blockcn.dev').replace(/\/+$/, '');
export const socialImage = {
  url: '/og.png',
  width: 1200,
  height: 630,
  alt: 'Blockcn: the block editor you own. Built on Tiptap and shadcn/ui. Ask AI and live collaboration.',
};
export const docsRoute = '/docs';
export const docsImageRoute = '/og/docs';
export const docsContentRoute = '/llms.mdx/docs';

// fill this with your actual GitHub info, for example:
export const gitConfig = {
  user: 'Abhishek758666',
  repo: 'blockcn',
  branch: 'main',
};

const getContentUrl = createGetUrl(docsContentRoute);

export function getPageMarkdownUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, 'content.md'];

  return { segments, url: getContentUrl(segments, page.locale) };
}

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, 'image.png'];

  return { segments, url: getImageUrl(segments, page.locale) };
}
