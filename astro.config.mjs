// @ts-check
import { readFileSync } from "node:fs";
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

const posts = JSON.parse(readFileSync(new URL("./src/data/posts.json", import.meta.url), "utf8"));
const lastmods = new Map(
  posts.map((post) => [`https://verkletree.com/blog/${post.slug}/`, post.modified || post.date]),
);

export default defineConfig({
  site: "https://verkletree.com",
  trailingSlash: "always",
  integrations: [
    sitemap({
      filter(page) {
        const pathname = new URL(page).pathname;
        return pathname !== "/cms/" && pathname !== "/admin/";
      },
      serialize(item) {
        const pathname = new URL(item.url).pathname;
        const lastmod = lastmods.get(item.url);
        let changefreq = "weekly";
        let priority = 0.7;
        if (pathname === "/") {
          changefreq = "weekly";
          priority = 1.0;
        } else if (pathname === "/blog/") {
          changefreq = "daily";
          priority = 0.9;
        } else if (lastmods.has(item.url)) {
          changefreq = "monthly";
          priority = 0.85;
        } else if (pathname.startsWith("/category/")) {
          changefreq = "weekly";
          priority = 0.75;
        } else if (pathname === "/contact/") {
          changefreq = "yearly";
          priority = 0.6;
        }
        return {
          ...item,
          ...(lastmod ? { lastmod } : {}),
          changefreq,
          priority,
        };
      },
    }),
  ],
  redirects: {
    "/admin": "/cms/",
  },
});
