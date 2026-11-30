import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    // The docs and the playground are other hosts; each lists its own pages.
    { url: SITE_URL, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/sponsor`, changeFrequency: "monthly", priority: 0.5 },
  ];
}
