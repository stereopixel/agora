import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import type { Deps } from "../deps";
import { RateLimiter } from "../lib/rate-limit";
import { err, ErrorBody, errors, json, signedIn, type SignedIn, Url } from "./common";

const Product = z
  .object({ productId: z.string(), item: z.string(), name: z.string(), price: z.number().int(), currency: z.string() })
  .openapi("Product");
const Catalog = z.object({ open: z.boolean(), products: z.array(Product) }).openapi("Catalog");
const CheckoutBody = z.object({ productId: z.string().min(1).max(100) });

/** Checkouts a signed-in account may start a minute: plenty for a person, little for a script. */
export const CHECKOUTS_PER_MINUTE = 10;

export function storeRoutes(deps: Deps) {
  const app = new OpenAPIHono<SignedIn>();
  const limiter = new RateLimiter(CHECKOUTS_PER_MINUTE, 60_000);

  app.openapi(
    createRoute({ method: "get", path: "/catalog", responses: { 200: json(Catalog, "What is for sale") } }),
    async (c) => {
      c.header("Cache-Control", "public, max-age=60");
      return c.json({ open: deps.shop.open, products: await deps.shop.catalog() }, 200);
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

  return app;
}
