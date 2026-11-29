import type { MetadataRoute } from "next";
import { DOCS_URL, SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, changeFrequency: "weekly", priority: 1 },
    // The docs app lists its own pages; this points crawlers at its start.
    { url: `${SITE_URL}${DOCS_URL}`, changeFrequency: "weekly", priority: 0.8 },
  ];
}
