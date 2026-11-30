import type { MetadataRoute } from "next";
import { indexable, site } from "@/lib/site";

/* `output: "export"` only exports a metadata route declared static. */
export const dynamic = "force-static";

/**
 * robots.txt, exported to out/robots.txt by `next build` itself.
 *
 * Crawling is allowed on every build. On a noindex build that is deliberate: a
 * crawler obeys noindex only on a page it may fetch, so `Disallow: /` would
 * hide the noindex meta and X-Robots-Tag and let bare URLs still be listed.
 * Only a production-origin build advertises the sitemap.
 */
export default function robots(): MetadataRoute.Robots {
  if (!indexable) return { rules: [{ userAgent: "*", allow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/" }],
    sitemap: `${site.url}/sitemap.xml`,
    host: site.url,
  };
}
