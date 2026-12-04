import { Polar } from "@polar-sh/sdk";

/** One thing for sale: a Polar product whose metadata names the item it grants. */
export interface Product {
  productId: string;
  /** The item id peers see (a skin id such as `back-ember`). */
  item: string;
  name: string;
  /** Minor units (cents). */
  price: number;
  currency: string;
}

/** The merchant of record, as the routes need it (faked in tests). */
export interface Shop {
  readonly open: boolean;
  catalog(): Promise<Product[]>;
  /** A hosted checkout for one product; returns its URL. */
  checkout(args: { productId: string; userId: string; email: string; successUrl: string }): Promise<string>;
  /** The customer portal (receipts, invoices) for a user who has bought something. */
  portal(userId: string): Promise<string>;
}

const ITEM = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** A live one-time product as Polar lists it. */
export interface ListedProduct {
  id: string;
  name: string;
  description: string | null;
  /** `metadata.item`, if it is a string. */
  item: string | null;
  /** Its fixed prices that aren't archived. */
  prices: { amount: number; currency: string }[];
}

/** Every one-time product that isn't archived (the shop's catalog and `store:sync` read these). */
export async function listProducts(polar: Polar): Promise<ListedProduct[]> {
  const out: ListedProduct[] = [];
  const pages = await polar.products.list({ isArchived: false, isRecurring: false, limit: 100 });
  for await (const page of pages) {
    for (const p of page.result.items) {
      const prices = p.prices.flatMap((x) =>
        "amountType" in x && x.amountType === "fixed" && !x.isArchived && "priceAmount" in x
          ? [{ amount: x.priceAmount, currency: x.priceCurrency }]
          : [],
      );
      const item = p.metadata?.item;
      out.push({ id: p.id, name: p.name, description: p.description ?? null, item: typeof item === "string" ? item : null, prices });
    }
  }
  return out;
}
const CATALOG_TTL_MS = 5 * 60_000;

export class PolarShop implements Shop {
  readonly #polar: Polar | null;
  #cache: { at: number; products: Product[] } | null = null;

  constructor(accessToken: string, server: "sandbox" | "production") {
    this.#polar = accessToken ? new Polar({ accessToken, server }) : null;
  }

  get open(): boolean {
    return this.#polar !== null;
  }

  async catalog(): Promise<Product[]> {
    if (!this.#polar) return [];
    if (this.#cache && Date.now() - this.#cache.at < CATALOG_TTL_MS) return this.#cache.products;
    const products: Product[] = (await listProducts(this.#polar)).flatMap(({ id, item, name, prices: [price] }) =>
      item && ITEM.test(item) && price
        ? [{ productId: id, item, name, price: price.amount, currency: price.currency }]
        : [],
    );
    this.#cache = { at: Date.now(), products };
    return products;
  }

  async checkout(args: { productId: string; userId: string; email: string; successUrl: string }): Promise<string> {
    if (!this.#polar) throw new Error("the store is closed");
    const c = await this.#polar.checkouts.create({
      products: [args.productId],
      externalCustomerId: args.userId,
      customerEmail: args.email,
      successUrl: args.successUrl,
      metadata: { userId: args.userId },
    });
    return c.url;
  }

  async portal(userId: string): Promise<string> {
    if (!this.#polar) throw new Error("the store is closed");
    const s = await this.#polar.customerSessions.create({ externalCustomerId: userId });
    return s.customerPortalUrl;
  }
}
