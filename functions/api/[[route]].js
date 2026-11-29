export async function onRequest(context) {
  const { request } = context;
  const incomingUrl = new URL(request.url);
  const targetUrl = `https://rotalifenci.netlify.app${incomingUrl.pathname}${incomingUrl.search}`;

  const fwdHeaders = new Headers(request.headers);
  fwdHeaders.delete("host");
  fwdHeaders.delete("cf-connecting-ip");
  fwdHeaders.delete("cf-ray");
  fwdHeaders.delete("cf-visitor");

  const init = {
    method: request.method,
    headers: fwdHeaders,
    redirect: "follow"
  };

  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = await request.arrayBuffer();
  }

  const upstream = await fetch(targetUrl, init);
  const respHeaders = new Headers(upstream.headers);
  respHeaders.set("X-Rotali-Edge", "cloudflare-pages");

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: respHeaders
  });
}
