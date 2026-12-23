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

/** Number of articles shown on each blog listing page. */
export const POSTS_PER_PAGE = 10;

/** Path for a blog listing page. Page 1 lives at /blog/. */
export function blogPagePath(page: number): string {
  return page <= 1 ? "/blog/" : `/blog/page/${page}/`;
}

export interface PaginatedPosts {
  items: Post[];
  currentPage: number;
  totalPages: number;
  totalPosts: number;
  /** 1-based index of the first item on this page (0 when there are no posts). */
  start: number;
  /** 1-based index of the last item on this page. */
  end: number;
}

export function paginatePosts(list: Post[], page: number, perPage = POSTS_PER_PAGE): PaginatedPosts {
  const totalPosts = list.length;
  const totalPages = Math.max(1, Math.ceil(totalPosts / perPage));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const offset = (currentPage - 1) * perPage;
  const items = list.slice(offset, offset + perPage);
  return {
    items,
    currentPage,
    totalPages,
    totalPosts,
    start: totalPosts === 0 ? 0 : offset + 1,
    end: offset + items.length,
  };
}

/**
 * Neighbours of a post in the blog's newest-first order.
 * "Newer" is the post published just after this one; "older" is the post published just before it.
 */
export function getAdjacentPosts(slug: string): { newer?: Post; older?: Post } {
  const index = posts.findIndex((p) => p.slug === slug);
  if (index === -1) return {};
  return {
    newer: index > 0 ? posts[index - 1] : undefined,
    older: index < posts.length - 1 ? posts[index + 1] : undefined,
  };
}
