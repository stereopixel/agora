import type { Kysely } from "kysely";
import type { AppDeps } from "../src/app";
import type { PriceList } from "../src/billing/prices";
import type { Product, Shop } from "../src/billing/shop";
import type { Database } from "../src/db/types";
import { Ed25519Key } from "../src/lib/ed25519";
import { TokenSigner } from "../src/lib/entitlements";

export const PRODUCTS: Product[] = [
  { productId: "prod_1", item: "coins-500", name: "500 coins", price: 499, currency: "eur" },
  // sold for money before coins: no longer listed
  { productId: "prod_old", item: "back-ember", name: "Ember card backs", price: 199, currency: "eur" },
];

export const PRICES: PriceList = {
  currency: "eur",
  bundles: { "coins-500": { price: 499, coins: 500 } },
  coins: { "back-ember": 200, "table-felt": 300 },
};

export class FakeShop implements Shop {
  open = true;
  checkouts: { productId: string; userId: string; email: string; successUrl: string }[] = [];
  async catalog() {
    return this.open ? PRODUCTS : [];
  }
  async checkout(args: { productId: string; userId: string; email: string; successUrl: string }) {
    this.checkouts.push(args);
    return `https://sandbox.polar.example/checkout/${args.productId}`;
  }
  async portal(userId: string) {
    return `https://sandbox.polar.example/portal/${userId}`;
  }
}

/** Requests carrying `x-test-user: <id>` are signed in as that user. */
export const TEST_USER_HEADER = "x-test-user";

export const SIGNING_SEED = "01".repeat(32);
export const testSigner = () => new TokenSigner("k1", new Ed25519Key(SIGNING_SEED));

export function testDeps(over: Partial<AppDeps> = {}): AppDeps {
  return {
    pingDb: async () => true,
    db: null as unknown as Kysely<Database>,
    auth: {
      handler: async () => new Response("auth", { status: 200 }),
      session: async (h) => {
        const id = h.get(TEST_USER_HEADER);
        return id ? { id, email: `${id}@example.test`, name: id } : null;
      },
    },
    store: true,
    shop: new FakeShop(),
    prices: PRICES,
    signer: testSigner(),
    turn: { secret: "turn-secret", urls: ["turn:turn.example.test:3478"], ttlSecs: 3600 },
    webhookSecret: "whsec-test",
    publicUrl: "http://localhost:5180",
    proxyHops: 1,
    now: () => 1_700_000_000_000,
    ...over,
  };
}
