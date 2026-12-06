import { Footer } from "@/components/Blocks/Footer";
import { Navbar } from "@/components/navbar";
import { ClickTracker } from "@/components/click-tracker";
import { PostHogPageView, PostHogProvider } from "@posthog/next";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { GITHUB_URL, SITE_URL } from "@/lib/site";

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

// The favicon, icons, manifest, and Open Graph/Twitter images are files in app/;
// metadataBase makes their URLs absolute.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  applicationName: "Blockcn",
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "Blockcn", locale: "en_US", url: "/", title, description },
  twitter: { card: "summary_large_image", title, description },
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
    },
    {
      "@type": "SoftwareSourceCode",
      name: "Blockcn",
      description,
      url: SITE_URL,
      codeRepository: GITHUB_URL,
      programmingLanguage: ["TypeScript", "React"],
      license: `${GITHUB_URL}/blob/main/LICENSE`,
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
