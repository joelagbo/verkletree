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

## Blog CMS

The admin lives at `/cms/` (and `/admin/` redirects there). It signs in with a GitHub token and commits changes to `src/data/posts.json` plus uploaded images. Cloudflare Pages then rebuilds the static site.

1. Open `/cms/`
2. Create a fine-grained GitHub token with **Contents: Read and write** on `joelagbo/verkletree`
3. Sign in, then create, edit, or delete posts

The token is stored in the browser tab only (`sessionStorage`). Existing posts open in HTML mode so their stored markup, including tables and SVG diagrams, is kept exactly, and new posts start in the visual editor. The CMS is `noindex, nofollow`, disallowed in `robots.txt`, and left out of the sitemap.

## Structure

- `src/lib/site.ts`: Brand settings, contact details, Correspond booking URL, client logos, stats, and testimonials.
- `src/data/posts.json`: Blog posts and client case studies organized under `roots`, `branches`, `proofs`, and `witness`.
- `src/pages/`: Homepage, About page, Blog index, Category pages, Post pages, News pages, Contact page, RSS feed, and 404 page.
- `scripts/generate-og-images.mjs`: Builds 1200x630 branded PNG cards for every blog post and news brief before `astro build` and `astro dev`. A new file in `src/data/news/` gets an image automatically.
