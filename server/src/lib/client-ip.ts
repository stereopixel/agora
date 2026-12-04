/**
 * The client's address as the outermost trusted proxy saw it. Each of `hops` proxies appends the
 * address it got the request from to X-Forwarded-For, so the entry `hops` from the end is the
 * client; anything before it is whatever the client sent and can't be trusted.
 */
export function clientIp(headers: Headers, hops: number, fallback = "unknown"): string {
  if (hops <= 0) return fallback;
  const chain = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return chain[chain.length - hops] ?? fallback;
}
