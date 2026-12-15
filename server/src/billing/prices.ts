import path from "node:path";
import { z } from "zod";

/**
 * `server/store-prices.json`: what money buys (coin bundles, sold by the merchant of record) and
 * what coins buy (items, sold here). Bundles are Polar products (`store:sync` keeps them in
 * step); item prices in coins never leave this server, so a client can't name its own price.
 */
const Amount = z.number().int().positive();
export const PriceList = z.object({
  /** The bundles' currency. */
  currency: z.string().min(3),
  /** Bundle id (a Polar product's `metadata.item`) → its price in minor units and the coins it gives. */
  bundles: z.record(z.string().regex(/^coins-[0-9]+$/), z.object({ price: Amount.min(50), coins: Amount })),
  /** Item id (a skin or pack) → its price in coins. */
  coins: z.record(z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/), Amount),
});
export type PriceList = z.infer<typeof PriceList>;

/**
 * What an item costs in coins, or undefined when it isn't for sale. Own keys only: an item id is
 * any lowercase word, and `prices.coins["constructor"]` would otherwise find Object's.
 */
export const priceOf = (prices: PriceList, item: string): number | undefined =>
  Object.hasOwn(prices.coins, item) ? prices.coins[item] : undefined;

/** The coin bundle sold under a product's `metadata.item`, if it is one (own keys only). */
export const bundleOf = (prices: PriceList, item: string): PriceList["bundles"][string] | undefined =>
  Object.hasOwn(prices.bundles, item) ? prices.bundles[item] : undefined;

export const PRICES_FILE = path.join(import.meta.dir, "../../store-prices.json");

export async function loadPrices(file = PRICES_FILE): Promise<PriceList> {
  return PriceList.parse(await Bun.file(file).json());
}
