// 301 redirect www.verkletree.com to the apex domain, preserving path and query.
export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.hostname === "www.verkletree.com") {
    url.hostname = "verkletree.com";
    url.protocol = "https:";
    return Response.redirect(url.toString(), 301);
  }
  return context.next();
}
