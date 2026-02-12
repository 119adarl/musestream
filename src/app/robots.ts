/**
 * Dynamic robots.txt generation for MuseStream.
 * Allows search engines to crawl public pages while blocking admin/API routes.
 */

import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/museums/", "/blog/", "/*-museum-tours"],
        disallow: [
          "/admin/",
          "/api/",
          "/settings/",
          "/profile/",
          "/dev/",
          "/history/",
          "/_next/",
        ],
      },
      {
        // Block AI training crawlers
        userAgent: ["GPTBot", "ChatGPT-User", "Google-Extended", "CCBot"],
        disallow: "/",
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
