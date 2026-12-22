import type { MetadataRoute } from "next";
import { PRIVACY_PATH, TERMS_PATH } from "@/lib/landing/legal-contact";
import { SITE_URL } from "@/lib/site-url";

/** The three pages that anybody can find. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", PRIVACY_PATH, TERMS_PATH].map((path) => ({ url: new URL(path, SITE_URL).href }));
}
