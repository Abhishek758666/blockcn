import { ClickTracker } from "@/components/click-tracker";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/site/tooltip";
import { PostHogPageView, PostHogProvider } from "@posthog/next";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { DOCS_URL, GITHUB_URL, PLAYGROUND_URL, SITE_URL, SOCIAL_IMAGE } from "@/lib/site";

const inter = localFont({
  src: "./fonts/Inter-Variable.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const schibsted = localFont({
  src: "./fonts/SchibstedGrotesk-Variable.woff2",
  variable: "--font-schibsted",
  weight: "400 900",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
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
    { media: "(prefers-color-scheme: dark)", color: "#111111" },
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

const accentScript = `try{var a=localStorage.getItem("blockcn-accent");if(a&&a!=="blue")document.documentElement.dataset.accent=a}catch(e){}`

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${schibsted.variable} ${geistMono.variable}`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
        <script dangerouslySetInnerHTML={{ __html: accentScript }} />
      </head>
      <body className="dark:bg-[#0B0B09]">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <TooltipProvider delayDuration={250}>
            <PostHogProvider clientOptions={{ api_host: "/ingest", defaults: "2026-08-30" }} bootstrapFlags>
              <PostHogPageView captureRouteTemplate />
              <ClickTracker surface="landing" />
              {children}
            </PostHogProvider>
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
