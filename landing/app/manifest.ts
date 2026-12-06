import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "blockcn — Notion-style block editor for shadcn/ui",
    short_name: "blockcn",
    description:
      "A Notion-style block editor built on Tiptap and shadcn/ui. Install it with one command and own every line.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#437cfc",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
