// Old root-level article URLs that moved under /blog/.
const MOVED_POSTS = new Set([
  "case-study-our-three-year-content-partnership-with-coingecko",
  "case-study-our-technical-writing-partnership-with-movement-labs",
  "case-study-our-two-year-growth-partnership-with-dexcheck-ai",
]);

export async function onRequest(context) {
  const url = new URL(context.request.url);

  // 301 redirect www.verkletree.com to the apex domain, preserving path and query.
  if (url.hostname === "www.verkletree.com") {
    url.hostname = "verkletree.com";
    url.protocol = "https:";
    const slug = url.pathname.replace(/^\/|\/$/g, "");
    if (MOVED_POSTS.has(slug)) url.pathname = `/blog/${slug}/`;
    return Response.redirect(url.toString(), 301);
  }

  // 301 redirect old /<case-study-slug>/ URLs (with or without trailing slash) to /blog/<slug>/.
  const slug = url.pathname.replace(/^\/|\/$/g, "");
  if (MOVED_POSTS.has(slug) && !url.pathname.startsWith("/blog/")) {
    url.pathname = `/blog/${slug}/`;
    return Response.redirect(url.toString(), 301);
  }

  return context.next();
}
