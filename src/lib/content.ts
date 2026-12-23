import postsData from "../data/posts.json";
import type { CategorySlug } from "./site";

export interface Post {
  slug: string;
  title: string;
  shortTitle: string;
  date: string;
  modified: string;
  category: CategorySlug;
  client?: string;
  serviceTag?: string;
  period?: string;
  clientLogo?: string;
  clientLogoClass?: string;
  excerpt: string;
  cardSummary: string;
  readingTime: number;
  content: string;
  author?: string;
  seoTitle?: string;
  faq?: { question: string; answer: string }[];
}

/** Canonical path for a post. All articles live under /blog/. */
export function postPath(slug: string): string {
  return `/blog/${slug}/`;
}

export const posts: Post[] = (postsData as Post[]).sort(
  (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
);

export function getPostBySlug(slug: string): Post | undefined {
  return posts.find((p) => p.slug === slug);
}

export function getPostsByCategory(category: CategorySlug): Post[] {
  return posts.filter((p) => p.category === category);
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
