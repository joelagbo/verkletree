import type { APIContext } from "astro";
import { SITE } from "../lib/site";
import { getRecentNews, newsPath } from "../lib/news";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Google News sitemap: news briefs published within the last 48 hours. */
export function GET(context: APIContext) {
  const site = (context.site ? context.site.toString() : SITE.url).replace(/\/$/, "");
  const items = getRecentNews(48);
  const urls = items
    .map((item) => {
      const published = new Date(item.date).toISOString();
      return [
        "  <url>",
        `    <loc>${escapeXml(`${site}${newsPath(item.slug)}`)}</loc>`,
        "    <news:news>",
        "      <news:publication>",
        `        <news:name>${escapeXml(`${SITE.name} News`)}</news:name>`,
        "        <news:language>en</news:language>",
        "      </news:publication>",
        `      <news:publication_date>${published}</news:publication_date>`,
        `      <news:title>${escapeXml(item.title)}</news:title>`,
        "    </news:news>",
        "  </url>",
      ].join("\n");
    })
    .join("\n");

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">',
    urls,
    "</urlset>",
    "",
  ]
    .filter((line, i) => !(i === 2 && line === ""))
    .join("\n");

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
