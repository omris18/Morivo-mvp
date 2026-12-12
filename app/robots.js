// /robots.txt: everything may be read; points search engines at the sitemap.
import { SITE_ORIGIN } from "../lib/siteMeta";
export const dynamic = "force-static";
export default function robots() {
  return { rules: [{ userAgent: "*", allow: "/" }], sitemap: `${SITE_ORIGIN}/sitemap.xml` };
}
