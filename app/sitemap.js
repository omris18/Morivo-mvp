// /sitemap.xml: the website pages and the legal pages, for search engines. The app itself (/)
// is not listed - it is a tool, not a page to find.
import { SITE_ORIGIN, SITE_PAGES } from "../lib/siteMeta";
export const dynamic = "force-static";
export default function sitemap() {
  const paths = [...Object.values(SITE_PAGES).map(p => p.path), "/privacy", "/terms", "/accessibility"];
  return paths.map(path => ({ url: `${SITE_ORIGIN}${path}`, changeFrequency: "weekly", priority: path === "/site" ? 1 : 0.6 }));
}
