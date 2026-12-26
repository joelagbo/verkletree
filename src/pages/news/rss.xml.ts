import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { SITE } from "../../lib/site";
import { getAllNews, newsPath } from "../../lib/news";

export function GET(context: APIContext) {
  return rss({
    title: `${SITE.name} News`,
    description:
      "Primary-source crypto technology updates from VerkleTree: protocol upgrades, client releases, Layer 2, ZK, security, and developer tooling.",
    site: context.site || SITE.url,
    items: getAllNews().map((item) => ({
      title: item.title,
      pubDate: new Date(item.date),
      description: item.summary,
      link: newsPath(item.slug),
      categories: [...new Set([item.category, item.project, ...item.tags])],
    })),
    customData: "<language>en</language>",
  });
}
