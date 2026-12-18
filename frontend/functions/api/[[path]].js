// Cloudflare Pages Function: forwards /api/* to the backend and adds the secret
// that the backend requires. BACKEND_URL and PROXY_SECRET are set in Pages settings.
export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const target = new URL(env.BACKEND_URL);
  target.pathname = url.pathname.replace(/^\/api/, "") || "/";
  target.search = url.search;

  const proxied = new Request(target, request);
  proxied.headers.set("x-proxy-secret", env.PROXY_SECRET);
  proxied.headers.set(
    "x-client-ip",
    request.headers.get("cf-connecting-ip") ?? "",
  );

  return fetch(proxied, { redirect: "manual" });
}
