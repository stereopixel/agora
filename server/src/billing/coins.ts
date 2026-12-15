import { randomUUID } from "node:crypto";
import { sql, type Kysely, type Transaction } from "kysely";
import type { Database } from "../db/types";

/** A user's coins: the sum of their ledger. */
export async function balance(db: Kysely<Database> | Transaction<Database>, userId: string): Promise<number> {
  const row = await db
    .selectFrom("coin_ledger")
    .select(sql<string>`coalesce(sum(delta), 0)`.as("total"))
    .where("user_id", "=", userId)
    .executeTakeFirst();
  return Number(row?.total ?? 0);
}

export type Spent =
  | { ok: true; balance: number }
  | { ok: false; reason: "owned" | "short"; balance: number };

/**
 * Buys one item with coins: in one transaction, holding a per-user lock so two purchases can't
 * both spend the same coins, it checks the item isn't owned yet and the coins cover it, then
 * records an order in coins, debits the ledger and grants the item.
 */
export function spend(db: Kysely<Database>, userId: string, item: string, price: number): Promise<Spent> {
  return db.transaction().execute(async (trx) => {
    await sql`select pg_advisory_xact_lock(hashtext(${`coins:${userId}`}))`.execute(trx);
    const before = await balance(trx, userId);
    const owned = await trx
      .selectFrom("entitlements")
      .select("item")
      .where("user_id", "=", userId)
      .where("item", "=", item)
      .where("revoked_at", "is", null)
      .executeTakeFirst();
    if (owned) return { ok: false, reason: "owned", balance: before };
    if (before < price) return { ok: false, reason: "short", balance: before };
    const id = `coins_${randomUUID()}`;
    await trx
      .insertInto("orders")
      .values({ id, user_id: userId, product_id: "coins", item, status: "paid", amount: price, currency: "coins", refunded_at: null })
      .execute();
    await trx.insertInto("coin_ledger").values({ user_id: userId, delta: -price, reason: "spend", order_id: id }).execute();
    await trx.insertInto("entitlements").values({ user_id: userId, item, order_id: id, revoked_at: null }).execute();
    return { ok: true, balance: before - price };
  });
}
