import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { bodyLimit } from "hono/body-limit";
import { CLIENT_IP_HEADER } from "./auth-header";
import type { AppDeps, Deps } from "./deps";
import { clientIp } from "./lib/client-ip";
import { RateLimiter } from "./lib/rate-limit";
import { logger } from "./logger";
import { accountRoutes } from "./routes/account";
import { err } from "./routes/common";
import { netRoutes } from "./routes/net";
import { storeRoutes } from "./routes/store";
import { webhookRoutes } from "./routes/webhooks";

export type { AppDeps } from "./deps";

/**
 * Sign-in codes one email address may be sent an hour, from anywhere: better-auth limits each
 * client address, which doesn't stop many addresses filling one person's inbox.
 */
export const CODES_PER_EMAIL_PER_HOUR = 5;
const SEND_CODE = "/api/auth/email-otp/send-verification-otp";

const Health = z.object({ ok: z.boolean() }).openapi("Health");
const Ready = z.object({ ok: z.boolean(), db: z.boolean() }).openapi("Ready");

const healthRoute = createRoute({
  method: "get",
  path: "/healthz",
  responses: { 200: { description: "Process is up", content: { "application/json": { schema: Health } } } },
});

const readyRoute = createRoute({
  method: "get",
  path: "/readyz",
  responses: {
    200: { description: "Ready to serve", content: { "application/json": { schema: Ready } } },
    503: { description: "A dependency is down", content: { "application/json": { schema: Ready } } },
  },
});

/**
 * The API. It is never in the game path: games run peer to peer. It signs people in, sells
 * cosmetics through the merchant of record, signs entitlement tokens peers check themselves, and
 * hands out short-lived relay credentials.
 */
export function createApp(input: AppDeps) {
  const deps: Deps = { ...input, now: input.now ?? Date.now };
  const app = new OpenAPIHono({
    defaultHook: (result, c) => {
      if (!result.success) return c.json(err("BAD_REQUEST", result.error.issues[0]?.message ?? "Bad request"), 400);
    },
  });

  app.onError((e, c) => {
    logger.error({ event: "api.error", path: c.req.path, error: e.message });
    return c.json(err("INTERNAL_ERROR", "Internal server error"), 500);
  });

  app.use(
    "/api/*",
    bodyLimit({
      maxSize: 256 * 1024,
      onError: (c) => {
        c.header("Connection", "close");
        return c.json(err("REQUEST_TOO_LARGE", "Request body too large"), 413);
      },
    }),
  );

  app.openapi(healthRoute, (c) => c.json({ ok: true }, 200));

  app.openapi(readyRoute, async (c) => {
    const db = await deps.pingDb();
    return c.json({ ok: db, db }, db ? 200 : 503);
  });

  // Sales: accounts exist only to buy, so with the store closed none of this is served.
  if (deps.store) {
    const codes = new RateLimiter(CODES_PER_EMAIL_PER_HOUR, 3600_000);
    // better-auth rate-limits by client address; hand it the one our proxies vouch for,
    // replacing anything the client sent under that name.
    app.on(["GET", "POST"], "/api/auth/*", async (c) => {
      if (c.req.path === SEND_CODE) {
        const body = (await c.req.raw.clone().json().catch(() => null)) as { email?: unknown } | null;
        const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
        if (email && !codes.take(email, deps.now()))
          return c.json(err("RATE_LIMITED", "Too many codes for that address; wait a while"), 429);
      }
      const req = new Request(c.req.raw);
      req.headers.set(CLIENT_IP_HEADER, clientIp(c.req.raw.headers, deps.proxyHops));
      return deps.auth.handler(req);
    });
    app.route("/api", storeRoutes(deps));
    app.route("/api", accountRoutes(deps));
  }
  app.route("/api", netRoutes(deps));
  // Webhooks stay: a refund of an earlier order must still apply while sales are off.
  app.route("/api", webhookRoutes(deps));

  app.doc31("/api/openapi.json", { openapi: "3.1.0", info: { title: "Agora API", version: "0.2.0" } });

  return app;
}
