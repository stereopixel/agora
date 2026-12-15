import { Hono } from "hono";
import { applyDelivery, BadSignature, verifyDelivery } from "../billing/webhook";
import type { Deps } from "../deps";
import { logger } from "../logger";
import { err } from "./common";

/** Polar deliveries. Not in the OpenAPI document: only Polar calls it. */
export function webhookRoutes(deps: Deps) {
  const app = new Hono();
  app.post("/webhooks/polar", async (c) => {
    if (!deps.webhookSecret) return c.json(err("NOT_CONFIGURED", "Webhooks are off"), 503);
    const body = await c.req.text();
    let delivery;
    try {
      delivery = verifyDelivery(body, c.req.raw.headers, deps.webhookSecret);
    } catch (e) {
      if (e instanceof BadSignature) {
        logger.warn({ event: "polar.webhook.bad_signature" });
        return c.json(err("BAD_SIGNATURE", "Bad signature"), 401);
      }
      throw e;
    }
    const outcome = await applyDelivery(deps.db, delivery, deps.prices);
    return c.json({ outcome }, 202);
  });
  return app;
}
