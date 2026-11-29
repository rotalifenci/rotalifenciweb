export async function onRequest(context) {
  const res = await context.next();
  if (res.status !== 404) {
    return res;
  }
  const incomingUrl = new URL(context.request.url);
  const subPath = incomingUrl.pathname.replace(/^\/assets\//, "");
  const rawUrl = `https://raw.githubusercontent.com/rotalifenci/rotalifenciweb/main/Web%20Sitem/assets/${subPath}`;
  const upstream = await fetch(rawUrl, { method: context.request.method });
  if (!upstream.ok) {
    return res;
  }
  const headers = new Headers(upstream.headers);
  headers.set("Cache-Control", "public, max-age=86400");
  return new Response(upstream.body, { status: upstream.status, headers });
}
