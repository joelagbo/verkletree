import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { posts, postPath, type Post } from "./content";

/** News categories used by VerkleTree News. */
export const NEWS_CATEGORIES = [
  "Protocol",
  "Layer 2",
  "ZK & Cryptography",
  "Clients & Infra",
  "DePIN & AI",
  "Security",
  "Dev Tooling",
] as const;

export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

export interface NewsSource {
  label: string;
  url: string;
}

/**
 * One VerkleTree News brief. Each story is stored as its own JSON file in
 * src/data/news/, named YYYY-MM-DD-<slug>.json, so news updates never touch
 * src/data/posts.json.
 */
export interface NewsItem {
  slug: string;
  title: string;
  seoTitle?: string;
  description: string;
  /** ISO-8601 with timezone offset, e.g. 2026-12-26T09:00:00+01:00 */
  date: string;
  modified?: string;
  category: NewsCategory;
  project: string;
  tags: string[];
  summary: string;
  readTime: string;
  sources: NewsSource[];
  relatedBlogSlugs?: string[];
  /** 400 to 500 words of clean semantic HTML. */
  content: string;
}

/** Canonical path for a news brief. */
export function newsPath(slug: string): string {
  return `/news/${slug}/`;
}

/**
 * Locate src/data/news from the source tree first, then from the project root,
 * so the loader works in Astro builds, the dev server, and plain Node scripts.
 */
function findNewsDir(): string | undefined {
  const candidates: string[] = [];
  try {
    candidates.push(resolve(dirname(fileURLToPath(import.meta.url)), "..", "data", "news"));
  } catch {
    // import.meta.url may be unavailable in some bundles; fall back to cwd.
  }
  candidates.push(resolve(process.cwd(), "src", "data", "news"));
  return candidates.find((dir) => existsSync(dir));
}

function loadNews(): NewsItem[] {
  const dir = findNewsDir();
  if (!dir) return [];
  const items: NewsItem[] = [];
  for (const file of readdirSync(dir)) {
    // Skip helper files such as _draft.json and anything that is not JSON.
    if (!file.endsWith(".json") || file.startsWith("_")) continue;
    const raw = readFileSync(join(dir, file), "utf8");
    try {
      items.push(JSON.parse(raw) as NewsItem);
    } catch (error) {
      throw new Error(`Invalid news JSON in src/data/news/${file}: ${(error as Error).message}`);
    }
  }
  return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

/** All published news briefs, newest first. */
export function getAllNews(): NewsItem[] {
  return loadNews();
}

export function getNewsBySlug(slug: string): NewsItem | undefined {
  return loadNews().find((item) => item.slug === slug);
}

/** News categories that currently have at least one brief, in the canonical order. */
export function getUsedNewsCategories(items: NewsItem[] = loadNews()): NewsCategory[] {
  return NEWS_CATEGORIES.filter((category) => items.some((item) => item.category === category));
}

/** Evergreen blog posts listed in relatedBlogSlugs, in the listed order. Unknown slugs are skipped. */
export function getRelatedBlogPosts(item: NewsItem): Post[] {
  return (item.relatedBlogSlugs || [])
    .map((slug) => posts.find((post) => post.slug === slug))
    .filter((post): post is Post => Boolean(post));
}

export { postPath };

/** Other recent briefs, newest first, excluding the current one. */
export function getMoreNews(slug: string, limit = 3): NewsItem[] {
  return loadNews()
    .filter((item) => item.slug !== slug)
    .slice(0, limit);
}

/** News briefs published within the given number of hours before "now" (default 48). */
export function getRecentNews(hours = 48, now: Date = new Date()): NewsItem[] {
  const cutoff = now.getTime() - hours * 60 * 60 * 1000;
  return loadNews().filter((item) => {
    const t = new Date(item.date).getTime();
    return t >= cutoff && t <= now.getTime() + 60 * 60 * 1000;
  });
}

const NEWS_TIME_ZONE = "Africa/Lagos";

/** e.g. "26 Dec 2026, 09:00 WAT" */
export function formatNewsDateTime(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: NEWS_TIME_ZONE,
  });
  const time = d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: NEWS_TIME_ZONE,
  });
  return `${date}, ${time} WAT`;
}

/** e.g. "26 Dec 2026" */
export function formatNewsDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: NEWS_TIME_ZONE,
  });
}
