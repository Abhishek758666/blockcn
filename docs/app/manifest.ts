import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Blockcn docs',
    short_name: 'Blockcn docs',
    description:
      'Documentation for Blockcn, a Notion-style block editor for shadcn/ui that you install as source code.',
    start_url: '/docs',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#437cfc',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
