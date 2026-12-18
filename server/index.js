// Serves the built frontend and forwards /api/* to the backend, adding the
// secret the backend requires. Env: BACKEND_URL, PROXY_SECRET, PORT.
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createProxyMiddleware } from "http-proxy-middleware";

const { BACKEND_URL, PROXY_SECRET = "", PORT = 4000 } = process.env;

if (!BACKEND_URL) {
  console.error("BACKEND_URL is not set");
  process.exit(1);
}
if (!PROXY_SECRET) {
  console.warn("PROXY_SECRET is not set: the backend gate will reject requests");
}

const dist = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../frontend/dist",
);

// Render's edge sets cf-connecting-ip; the rest are fallbacks.
const clientIp = (req) =>
  req.headers["cf-connecting-ip"] ||
  req.headers["x-forwarded-for"]?.split(",")[0].trim() ||
  req.socket.remoteAddress ||
  "";

const app = express();
app.disable("x-powered-by");

app.use((_, res, next) => {
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  next();
});

app.use(
  "/api",
  createProxyMiddleware({
    target: BACKEND_URL,
    changeOrigin: true,
    on: {
      proxyReq: (proxyReq, req) => {
        const ip = clientIp(req);
        // Edge headers of the incoming request must not be replayed to the
        // backend's own edge, which can reject them as a request loop.
        for (const name of proxyReq.getHeaderNames()) {
          if (name.startsWith("cf-") || name === "cdn-loop") {
            proxyReq.removeHeader(name);
          }
        }
        proxyReq.setHeader("x-proxy-secret", PROXY_SECRET);
        proxyReq.setHeader("x-client-ip", ip);
      },
    },
  }),
);

app.get("/ping", (_, res) => res.send("pong"));
app.use(express.static(dist));
// Client-side routes (React Router) all load the same page.
app.get("*", (_, res) => res.sendFile(path.join(dist, "index.html")));

app.listen(PORT, () => console.log(`Server on port ${PORT}`));

// Keeps a free-tier instance awake. The request has to go through the public
// URL: Render provides it itself, elsewhere set SELF_URL.
const { SELF_URL, RENDER_EXTERNAL_URL, RAILWAY_PUBLIC_DOMAIN } = process.env;
const selfUrl =
  SELF_URL ||
  RENDER_EXTERNAL_URL ||
  (RAILWAY_PUBLIC_DOMAIN && `https://${RAILWAY_PUBLIC_DOMAIN}`);

if (selfUrl) {
  setInterval(
    async () => {
      try {
        const response = await fetch(`${selfUrl}/ping`);
        console.log("Keep-alive:", response.status);
      } catch (error) {
        console.error("Keep-alive request failed:", error);
      }
    },
    13 * 60 * 1000,
  );
}
