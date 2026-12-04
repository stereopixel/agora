import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import type { Deps } from "../deps";
import { clientIp } from "../lib/client-ip";
import { RateLimiter } from "../lib/rate-limit";
import { turnCredentials } from "../lib/turn";
import { err, json, ErrorBody } from "./common";

const Turn = z
  .object({
    iceServers: z.array(z.object({ urls: z.array(z.string()), username: z.string(), credential: z.string() })),
    expiresAt: z.number().int(),
  })
  .openapi("TurnCredentials");

/** Relay credentials an address may fetch a minute (a page asks once per connection attempt). */
export const TURN_PER_MINUTE = 30;

/** Relay credentials for anyone, guests included (playing never needs an account). */
export function netRoutes(deps: Deps) {
  const app = new OpenAPIHono();
  const limiter = new RateLimiter(TURN_PER_MINUTE, 60_000);

  app.openapi(
    createRoute({
      method: "get",
      path: "/turn",
      responses: { 200: json(Turn, "Short-lived TURN credentials"), 429: json(ErrorBody, "Too many requests") },
    }),
    async (c) => {
      const now = deps.now();
      if (!limiter.take(clientIp(c.req.raw.headers, deps.proxyHops), now))
        return c.json(err("RATE_LIMITED", "Too many requests"), 429);
      c.header("Cache-Control", "no-store");
      return c.json(turnCredentials(deps.turn, Math.floor(now / 1000)), 200);
    },
  );

  return app;
}
