import { Footer } from "@/components/Blocks/Footer";
import { Navbar } from "@/components/navbar";
import { ClickTracker } from "@/components/click-tracker";
import { PostHogPageView, PostHogProvider } from "@posthog/next";
import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { SITE_URL } from "@/lib/site";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const title = "blockcn — Notion-style block editor for shadcn/ui";
const description =
  "A Notion-style block editor built on Tiptap and shadcn/ui, with Ask AI and real-time collaboration. Install it into your repo with one command and own every line.";

// The icon, Open Graph, and Twitter images are files in app/; metadataBase makes their URLs absolute.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "blockcn", url: "/", title, description },
  twitter: { card: "summary_large_image", title, description },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn("font-sans", inter.variable)}>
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
