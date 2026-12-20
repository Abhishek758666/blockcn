import { RootProvider } from 'fumadocs-ui/provider/next';
import { PostHogPageView, PostHogProvider } from '@posthog/next';
import { ClickTracker } from '@/components/click-tracker';
import type { Metadata, Viewport } from 'next';
import './global.css';
import { Geist, Geist_Mono } from 'next/font/google';
import { siteUrl, socialImage } from '@/lib/shared';

const geistSans = Geist({
  subsets: ['latin'],
  variable: '--font-geist-sans',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    template: '%s · Blockcn docs',
    default: 'Blockcn docs: a Notion-style editor for shadcn/ui',
  },
  description:
    'Install a Notion-style block editor into your Next.js or React app with one shadcn command. Tables, media, Ask AI and real-time collaboration included.',
  applicationName: 'Blockcn docs',
  // Pages set their own title, description, and URL; these are the shared defaults.
  openGraph: { type: 'website', siteName: 'Blockcn docs', locale: 'en_US', images: [socialImage] },
  twitter: { card: 'summary_large_image', images: [socialImage] },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}
      suppressHydrationWarning
    >
      <body className="flex flex-col min-h-screen">
        <PostHogProvider clientOptions={{ api_host: '/ingest', defaults: '2026-08-30' }} bootstrapFlags>
          <PostHogPageView captureRouteTemplate />
          <ClickTracker surface="docs" />
          <RootProvider>{children}</RootProvider>
        </PostHogProvider>
      </body>
    </html>
  );
}
