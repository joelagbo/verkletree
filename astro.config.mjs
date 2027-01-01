// @ts-check
import { readdirSync, readFileSync } from "node:fs";
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { generateOgImages } from "./scripts/generate-og-images.mjs";

/** Generate branded 1200px cards before every Astro build or dev server start. */
function ogImagesIntegration() {
  return {
    name: "verkletree-og-images",
    hooks: {
      "astro:config:setup": async () => {
        await generateOgImages();
      },
    },
  };
}

const posts = JSON.parse(readFileSync(new URL("./src/data/posts.json", import.meta.url), "utf8"));
const lastmods = new Map(
  posts.map((post) => [`https://verkletree.com/blog/${post.slug}/`, post.modified || post.date]),
);

// News briefs live one per file in src/data/news/ (files starting with "_" are ignored).
const newsDir = new URL("./src/data/news/", import.meta.url);
let newsItems = [];
try {
  newsItems = readdirSync(newsDir)
    .filter((file) => file.endsWith(".json") && !file.startsWith("_"))
    .map((file) => JSON.parse(readFileSync(new URL(file, newsDir), "utf8")));
} catch {
  newsItems = [];
}
for (const item of newsItems) {
  lastmods.set("https://verkletree.com/news/" + item.slug + "/", item.modified || item.date);
}
const latestNewsDate = newsItems
  .map((item) => item.modified || item.date)
  .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];

export default defineConfig({
  site: "https://verkletree.com",
  trailingSlash: "always",
  integrations: [
    ogImagesIntegration(),
    sitemap({
      filter(page) {
        const pathname = new URL(page).pathname;
        return pathname !== "/cms/" && pathname !== "/admin/";
      },
      serialize(item) {
        const pathname = new URL(item.url).pathname;
        const lastmod = pathname === "/news/" ? latestNewsDate : lastmods.get(item.url);
        let changefreq = "weekly";
        let priority = 0.7;
        if (pathname === "/") {
          changefreq = "weekly";
          priority = 1.0;
        } else if (pathname === "/blog/") {
          changefreq = "daily";
          priority = 0.9;
        } else if (pathname === "/news/") {
          changefreq = "hourly";
          priority = 0.9;
        } else if (pathname.startsWith("/news/") && lastmods.has(item.url)) {
          changefreq = "daily";
          priority = 0.8;
        } else if (lastmods.has(item.url)) {
          changefreq = "monthly";
          priority = 0.85;
        } else if (pathname.startsWith("/category/")) {
          changefreq = "weekly";
          priority = 0.75;
        } else if (pathname === "/glossary/") {
          changefreq = "monthly";
          priority = 0.8;
        } else if (pathname === "/contact/") {
          changefreq = "yearly";
          priority = 0.6;
        } else if (pathname === "/about/") {
          changefreq = "monthly";
          priority = 0.7;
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
