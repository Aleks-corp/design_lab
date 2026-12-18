import { createHash, timingSafeEqual } from "crypto";
import { NextFunction, Request, Response } from "express";

// Endpoints that WayForPay (or the payer's browser coming back from it) calls directly.
const PUBLIC_POST_PATHS = new Set([
  "/users/payment-webhook",
  "/users/payment-return",
]);

const hash = (value: string) => createHash("sha256").update(value).digest();

/**
 * Lets through only requests that came via the frontend proxy, which proves
 * itself with PROXY_SECRET. Without PROXY_SECRET the gate is off (local dev).
 */
const proxyGate = (req: Request, res: Response, next: NextFunction) => {
  const secret = process.env.PROXY_SECRET;
  if (!secret) return next();

  const sent = req.get("x-proxy-secret");
  if (sent && timingSafeEqual(hash(sent), hash(secret))) {
    // Behind the proxy the real client IP arrives in x-client-ip. Controllers
    // read x-forwarded-for, so put it there.
    const clientIp = req.get("x-client-ip");
    if (clientIp) req.headers["x-forwarded-for"] = clientIp;
    return next();
  }

  if (req.method === "POST" && PUBLIC_POST_PATHS.has(req.path)) return next();

  res.status(404).json({ message: "Not found" });
};

export default proxyGate;
