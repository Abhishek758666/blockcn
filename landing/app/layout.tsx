import { Footer } from "@/components/Blocks/Footer";
import { Navbar } from "@/components/navbar";
import { ClickTracker } from "@/components/click-tracker";
import { PostHogPageView, PostHogProvider } from "@posthog/next";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { DOCS_URL, GITHUB_URL, PLAYGROUND_URL, SITE_URL, SOCIAL_IMAGE } from "@/lib/site";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const title = "Blockcn — Notion-style block editor for shadcn/ui";
const description =
  "A Notion-style block editor built on Tiptap and shadcn/ui, with Ask AI and real-time collaboration. Install it with one command and own every line.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  applicationName: "Blockcn",
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "Blockcn", locale: "en_US", url: "/", title, description, images: [SOCIAL_IMAGE] },
  twitter: { card: "summary_large_image", title, description, images: [SOCIAL_IMAGE] },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "Blockcn",
      description,
      inLanguage: "en",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Blockcn",
      url: SITE_URL,
      logo: `${SITE_URL}/icon-512.png`,
      sameAs: [GITHUB_URL],
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#software`,
      name: "Blockcn",
      description,
      url: SITE_URL,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Web",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      downloadUrl: `${SITE_URL}/r/editor-shell.json`,
      softwareHelp: DOCS_URL,
      installUrl: DOCS_URL,
      screenshot: `${SITE_URL}${SOCIAL_IMAGE.url}`,
      featureList: [
        "Notion-style block editor",
        "shadcn/ui registry install",
        "Ask AI",
        "Real-time collaboration",
        "Tables, media, and whiteboards",
      ],
      isPartOf: { "@id": `${SITE_URL}/#website` },
    },
    {
      "@type": "SoftwareSourceCode",
      name: "Blockcn",
      description,
      url: SITE_URL,
      codeRepository: GITHUB_URL,
      programmingLanguage: ["TypeScript", "React"],
      license: `${GITHUB_URL}/blob/main/LICENSE`,
      runtimePlatform: "React",
      targetProduct: { "@id": `${SITE_URL}/#software` },
      isPartOf: { "@id": `${SITE_URL}/#website` },
    },
    {
      "@type": "WebApplication",
      name: "Blockcn playground",
      url: PLAYGROUND_URL,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Any",
      isPartOf: { "@id": `${SITE_URL}/#website` },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn("font-sans", inter.variable)}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable}  antialiased`}
      >
        <PostHogProvider clientOptions={{ api_host: "/ingest", defaults: "2026-08-30" }} bootstrapFlags>
          <PostHogPageView captureRouteTemplate />
          <ClickTracker surface="landing" />
          <div className="max-w-[1200px] relative mx-auto">
            <Navbar />
            {children}
            <Footer />
          </div>
        </PostHogProvider>
      </body>
    </html>
  );
}
