import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { SITE } from "../lib/site";
import { posts, postPath } from "../lib/content";

export function GET(context: APIContext) {
  return rss({
    title: `${SITE.name} Blog`,
    description: SITE.description,
    site: context.site || SITE.url,
    items: posts.map((post) => ({
      title: post.title,
      pubDate: new Date(post.date),
      description: post.excerpt,
      link: postPath(post.slug),
    })),
  });
}
