import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

/**
 * Every page can be read, because the ones that stay out of search results say so themselves ("noindex")
 * and a page that cannot be read cannot say it.
 * https://developers.google.com/search/docs/crawling-indexing/block-indexing
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: new URL("/sitemap.xml", SITE_URL).href,
  };
}
