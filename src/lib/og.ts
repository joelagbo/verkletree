import { SITE } from "./site";

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

export function defaultOgImagePath(): string {
  return "/images/og/default.png";
}

export function blogOgImagePath(slug: string): string {
  return `/images/og/blog/${slug}.png`;
}

export function newsOgImagePath(slug: string): string {
  return `/images/og/news/${slug}.png`;
}

export function absoluteOgUrl(path: string): string {
  return `${SITE.url}${path}`;
}

export function imageJsonLd(path: string, alt: string) {
  return {
    "@type": "ImageObject",
    url: absoluteOgUrl(path),
    width: OG_WIDTH,
    height: OG_HEIGHT,
    caption: alt,
  };
}
