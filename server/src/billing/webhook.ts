import { Webhook, WebhookVerificationError } from "standardwebhooks";
import { z } from "zod";
import type { Kysely } from "kysely";
import type { Database } from "../db/types";
import { bundleOf, type PriceList } from "./prices";
import { logger } from "../logger";

/**
 * Polar webhooks (Standard Webhooks signatures). We verify the signature ourselves and read only
 * the fields we need from the raw JSON (snake_case on the wire), so an SDK schema change can't
 * make us drop a paid order.
 *
 * A paid order for a coin bundle (`prices.bundles`) credits the buyer's coins; any other paid
 * order grants its item (sales before coins, kept working). A full refund takes back what the
 * order gave: the coins (the balance may go below zero) or the item.
 *
 * Each delivery is applied in one transaction that also records its `webhook-id`, so a retried
 * delivery changes nothing. Errors propagate (Polar retries on a non-2xx); a delivery that can
 * never apply (no user, no item) is logged and acknowledged instead, and left unrecorded so a
 * redelivery after fixing the product still counts.
 */

const Meta = z.record(z.string(), z.unknown()).nullish();

const OrderData = z.object({
  id: z.string().min(1),
  status: z.string(),
  total_amount: z.number().int(),
  currency: z.string(),
  product_id: z.string().nullish(),
  product: z.object({ id: z.string(), metadata: Meta }).nullish(),
  customer: z.object({ external_id: z.string().nullish() }).nullish(),
  metadata: Meta,
});

const Event = z.object({ type: z.string(), data: z.unknown() });

export type Outcome = "applied" | "duplicate" | "ignored" | "unusable";

export class BadSignature extends Error {}

export function verifyDelivery(body: string, headers: Headers, secret: string): { id: string; type: string; data: unknown } {
  const h = {
    "webhook-id": headers.get("webhook-id") ?? "",
    "webhook-timestamp": headers.get("webhook-timestamp") ?? "",
    "webhook-signature": headers.get("webhook-signature") ?? "",
  };
  try {
    // Polar's secret is used as raw bytes; standardwebhooks expects them base64-encoded.
    const parsed = Event.parse(new Webhook(Buffer.from(secret, "utf-8").toString("base64")).verify(body, h));
    return { id: h["webhook-id"], ...parsed };
  } catch (e) {
    if (e instanceof WebhookVerificationError || e instanceof z.ZodError) throw new BadSignature(String(e));
    throw e;
  }
}

export async function applyDelivery(
  db: Kysely<Database>,
  delivery: { id: string; type: string; data: unknown },
  prices: PriceList,
): Promise<Outcome> {
  if (delivery.type !== "order.paid" && delivery.type !== "order.refunded") return "ignored";
  const parsed = OrderData.safeParse(delivery.data);
  if (!parsed.success) {
    logger.error({ event: "polar.webhook.unusable", id: delivery.id, type: delivery.type, error: parsed.error.message });
    return "unusable";
  }
  const order = parsed.data;
  const meta = order.metadata?.userId;
  const userId = order.customer?.external_id ?? (typeof meta === "string" ? meta : undefined);
  const item = order.product?.metadata?.item;
  const productId = order.product_id ?? order.product?.id;
  if (delivery.type === "order.paid" && (typeof item !== "string" || !productId)) {
    logger.error({ event: "polar.webhook.unusable", id: delivery.id, order: order.id, reason: "product has no metadata.item" });
    return "unusable";
  }

  return db.transaction().execute(async (trx) => {
    const claimed = await trx
      .insertInto("webhook_deliveries")
      .values({ id: delivery.id, type: delivery.type })
      .onConflict((oc) => oc.column("id").doNothing())
      .returning("id")
      .executeTakeFirst();
    if (!claimed) return "duplicate" as const;

    const user = userId
      ? await trx.selectFrom("user").select("id").where("id", "=", userId).executeTakeFirst()
      : undefined;
    const refunded = delivery.type === "order.refunded" && order.status === "refunded";
    // Deliveries can arrive in any order: a refund seen first records the order as refunded,
    // and the payment that follows then grants nothing.
    if (delivery.type === "order.paid" || refunded) {
      await trx
        .insertInto("orders")
        .values({
          id: order.id,
          user_id: user?.id ?? null,
          product_id: productId ?? "",
          item: typeof item === "string" ? item : "",
          status: refunded ? "refunded" : "paid",
          amount: order.total_amount,
          currency: order.currency,
          refunded_at: refunded ? new Date() : null,
        })
        .onConflict((oc) => oc.column("id").doNothing())
        .execute();
    }

    if (delivery.type === "order.paid") {
      const row = await trx.selectFrom("orders").select("status").where("id", "=", order.id).executeTakeFirst();
      if (row?.status === "refunded") {
        logger.info({ event: "polar.order.paid_after_refund", order: order.id });
        return "applied" as const;
      }
      const bundle = bundleOf(prices, item as string);
      if (user && bundle) {
        await trx
          .insertInto("coin_ledger")
          .values({ user_id: user.id, delta: bundle.coins, reason: "bundle", order_id: order.id })
          .onConflict((oc) => oc.columns(["order_id", "reason"]).doNothing())
          .execute();
      } else if (user) {
        await trx
          .insertInto("entitlements")
          .values({ user_id: user.id, item: item as string, order_id: order.id, revoked_at: null })
          .onConflict((oc) => oc.columns(["user_id", "item", "order_id"]).doNothing())
          .execute();
      } else {
        // Paid but nobody to give it to (deleted account, or a checkout made outside the site).
        logger.warn({ event: "polar.order.no_user", order: order.id, userId });
      }
      logger.info({ event: "polar.order.paid", order: order.id, item, user: user?.id });
      return "applied" as const;
    }

    // A partial refund keeps the item; only a full refund takes it back.
    if (!refunded) return "applied" as const;
    const now = new Date();
    await trx.updateTable("orders").set({ status: "refunded", refunded_at: now }).where("id", "=", order.id).execute();
    await trx
      .updateTable("entitlements")
      .set({ revoked_at: now })
      .where("order_id", "=", order.id)
      .where("revoked_at", "is", null)
      .execute();
    // A bundle's coins go back the way they came, once.
    const credit = await trx
      .selectFrom("coin_ledger")
      .select(["user_id", "delta"])
      .where("order_id", "=", order.id)
      .where("reason", "=", "bundle")
      .executeTakeFirst();
    if (credit)
      await trx
        .insertInto("coin_ledger")
        .values({ user_id: credit.user_id, delta: -credit.delta, reason: "refund", order_id: order.id })
        .onConflict((oc) => oc.columns(["order_id", "reason"]).doNothing())
        .execute();
    logger.info({ event: "polar.order.refunded", order: order.id });
    return "applied" as const;
  });
}
