import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { spend } from "../billing/coins";
import { priceOf } from "../billing/prices";
import type { Deps } from "../deps";
import { Item } from "../lib/entitlements";
import { RateLimiter } from "../lib/rate-limit";
import { err, ErrorBody, errors, json, signedIn, type SignedIn, Url } from "./common";

const Product = z
  .object({ productId: z.string(), item: z.string(), name: z.string(), price: z.number().int(), currency: z.string() })
  .openapi("Product");
const Catalog = z
  .object({
    open: z.boolean(),
    /** What money buys: the coin bundles on sale. */
    products: z.array(Product),
    /** Coins each bundle gives, by its item id. */
    bundles: z.record(z.string(), z.number().int()),
    /** What coins buy: item id → price in coins. */
    coins: z.record(z.string(), z.number().int()),
  })
  .openapi("Catalog");
const CheckoutBody = z.object({ productId: z.string().min(1).max(100) });
const BuyBody = z.object({ item: Item });
const Bought = z.object({ item: z.string(), coins: z.number().int() }).openapi("Bought");
const Short = ErrorBody.extend({ coins: z.number().int() });

/** Checkouts a signed-in account may start a minute: plenty for a person, little for a script. */
export const CHECKOUTS_PER_MINUTE = 10;

export function storeRoutes(deps: Deps) {
  const app = new OpenAPIHono<SignedIn>();
  const limiter = new RateLimiter(CHECKOUTS_PER_MINUTE, 60_000);

  app.openapi(
    createRoute({ method: "get", path: "/catalog", responses: { 200: json(Catalog, "What is for sale") } }),
    async (c) => {
      c.header("Cache-Control", "public, max-age=60");
      const bundles = Object.fromEntries(Object.entries(deps.prices.bundles).map(([id, b]) => [id, b.coins]));
      return c.json(
        {
          open: deps.shop.open,
          // only bundles: an item sold for money before coins is bought with coins now
          products: (await deps.shop.catalog()).filter((p) => Object.hasOwn(bundles, p.item)),
          bundles,
          coins: deps.prices.coins,
        },
        200,
      );
    },
  );

  app.openapi(
    createRoute({
      method: "post",
      path: "/checkout",
      middleware: signedIn(deps, "Sign in to buy"),
      request: { body: { content: { "application/json": { schema: CheckoutBody } } } },
      responses: {
        200: json(Url, "Hosted checkout to send the buyer to"),
        404: json(ErrorBody, "No such product"),
        429: json(ErrorBody, "Too many requests"),
        ...errors,
      },
    }),
    async (c) => {
      const user = c.get("user");
      if (!limiter.take(user.id, deps.now()))
        return c.json(err("RATE_LIMITED", "Too many checkouts; wait a minute"), 429);
      if (!deps.shop.open) return c.json(err("STORE_CLOSED", "The store is closed"), 503);
      const { productId } = c.req.valid("json");
      const product = (await deps.shop.catalog()).find((p) => p.productId === productId);
      if (!product) return c.json(err("NOT_FOUND", "No such product"), 404);
      const url = await deps.shop.checkout({
        productId,
        userId: user.id,
        email: user.email,
        successUrl: `${deps.publicUrl}/account?checkout={CHECKOUT_ID}`,
      });
      return c.json({ url }, 200);
    },
  );

  app.openapi(
    createRoute({
      method: "post",
      path: "/buy",
      middleware: signedIn(deps, "Sign in to buy"),
      request: { body: { content: { "application/json": { schema: BuyBody } } } },
      responses: {
        200: json(Bought, "Bought: the item is yours, and the coins left"),
        402: json(Short, "Not enough coins"),
        404: json(ErrorBody, "Not for sale"),
        409: json(Short, "Already yours"),
        429: json(ErrorBody, "Too many requests"),
        ...errors,
      },
    }),
    async (c) => {
      const user = c.get("user");
      if (!limiter.take(user.id, deps.now())) return c.json(err("RATE_LIMITED", "Too many requests; wait a minute"), 429);
      const { item } = c.req.valid("json");
      const price = priceOf(deps.prices, item);
      if (price === undefined) return c.json(err("NOT_FOUND", "Not for sale"), 404);
      const r = await spend(deps.db, user.id, item, price);
      if (r.ok) return c.json({ item, coins: r.balance }, 200);
      return r.reason === "owned"
        ? c.json({ ...err("OWNED", "You already have this"), coins: r.balance }, 409)
        : c.json({ ...err("NOT_ENOUGH_COINS", "Not enough coins"), coins: r.balance }, 402);
    },
  );

  return app;
}
