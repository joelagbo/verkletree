# VerkleTree

Official website for **VerkleTree** (https://verkletree.com), a Candescence Studios crypto marketing and content publication.

## Stack

- Astro 5 static site
- Deployed on Cloudflare Pages
- Sitemap (`@astrojs/sitemap`) and RSS (`@astrojs/rss`)

## Local development

```bash
npm install
npm run dev
npm run build
```

## Structure

- `src/lib/site.ts`: Brand settings, contact details, Correspond booking URL, client logos, stats, and testimonials.
- `src/data/posts.json`: Blog posts and client case studies organized under `roots`, `branches`, `proofs`, and `witness`.
- `src/pages/`: Homepage, Blog index, Category pages, Post pages, Contact page, RSS feed, and 404 page.
