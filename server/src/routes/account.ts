import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { balance } from "../billing/coins";
import type { Deps } from "../deps";
import { Hex32, Item } from "../lib/entitlements";
import { RateLimiter } from "../lib/rate-limit";
import { err, ErrorBody, errors, json, signedIn, type SignedIn, Url } from "./common";

/** Entitlement tokens an account may ask for a minute. */
export const TOKENS_PER_MINUTE = 30;

const Order = z
  .object({
    id: z.string(),
    item: z.string(),
    status: z.enum(["paid", "refunded"]),
    amount: z.number().int(),
    currency: z.string(),
    paidAt: z.string(),
  })
  .openapi("Order");
const Me = z
  .object({
    user: z.object({ id: z.string(), email: z.string(), name: z.string() }),
    items: z.array(z.string()),
    /** Coins to spend in the shop. */
    coins: z.number().int(),
    orders: z.array(Order),
  })
  .openapi("Me");
const TokenBody = z.object({
  /** The seat signing key the token is for (fresh at every table). */
  key: Hex32,
  /** What the seat's look needs; the token carries only those the account owns. */
  items: z.array(Item).max(64),
});
const Token = z
  .object({ token: z.string(), items: z.array(z.string()) })
  .openapi("EntitlementToken");

export function accountRoutes(deps: Deps) {
  const app = new OpenAPIHono<SignedIn>();
  const auth = signedIn(deps);
  // A page asks once per table it sits at.
  const tokens = new RateLimiter(TOKENS_PER_MINUTE, 60_000);

  const items = async (userId: string) =>
    (
      await deps.db
        .selectFrom("entitlements")
        .select("item")
        .distinct()
        .where("user_id", "=", userId)
        .where("revoked_at", "is", null)
        .orderBy("item")
        .execute()
    ).map((r) => r.item);

  app.openapi(
    createRoute({ method: "get", path: "/me", middleware: auth, responses: { 200: json(Me, "The signed-in account"), ...errors } }),
    async (c) => {
      const user = c.get("user");
      const orders = await deps.db
        .selectFrom("orders")
        .select(["id", "item", "status", "amount", "currency", "paid_at"])
        .where("user_id", "=", user.id)
        .orderBy("paid_at", "desc")
        .execute();
      c.header("Cache-Control", "no-store");
      return c.json(
        {
          user,
          items: await items(user.id),
          coins: await balance(deps.db, user.id),
          orders: orders.map(({ paid_at, ...o }) => ({ ...o, paidAt: paid_at.toISOString() })),
        },
        200,
      );
    },
  );

  app.openapi(
    createRoute({
      method: "delete",
      path: "/me",
      middleware: auth,
      responses: { 204: { description: "Account, sign-ins and purchases deleted" }, ...errors },
    }),
    async (c) => {
      const user = c.get("user");
      // Sessions, passkeys and entitlements go with the user (cascade); orders stay, anonymised,
      // because the merchant of record keeps the invoices anyway.
      await deps.db.deleteFrom("user").where("id", "=", user.id).execute();
      return c.body(null, 204);
    },
  );

  app.openapi(
    createRoute({
      method: "post",
      path: "/me/portal",
      middleware: auth,
      responses: { 200: json(Url, "Receipts and invoices at the merchant of record"), ...errors },
    }),
    async (c) => {
      const user = c.get("user");
      if (!deps.shop.open) return c.json(err("STORE_CLOSED", "The store is closed"), 503);
      return c.json({ url: await deps.shop.portal(user.id) }, 200);
    },
  );

  app.openapi(
    createRoute({
      method: "post",
      path: "/entitlements/token",
      middleware: auth,
      request: { body: { content: { "application/json": { schema: TokenBody } } } },
      responses: {
        200: json(Token, "A signed token for this seat"),
        429: json(ErrorBody, "Too many requests"),
        ...errors,
      },
    }),
    async (c) => {
      const user = c.get("user");
      if (!tokens.take(user.id, deps.now())) return c.json(err("RATE_LIMITED", "Too many requests"), 429);
      if (!deps.signer) return c.json(err("NO_TOKENS", "This server doesn't issue tokens"), 503);
      const { key, items: wanted } = c.req.valid("json");
      const owned = (await items(user.id)).filter((i) => wanted.includes(i));
      const { token, claims } = deps.signer.issue(key, owned);
      c.header("Cache-Control", "no-store");
      return c.json({ token, items: claims.items }, 200);
    },
  );

  return app;
}
