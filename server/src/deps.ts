import type { Kysely } from "kysely";
import type { SessionUser } from "./auth";
import type { PriceList } from "./billing/prices";
import type { Shop } from "./billing/shop";
import type { Database } from "./db/types";
import type { TokenSigner } from "./lib/entitlements";
import type { TurnConfig } from "./lib/turn";

/** Everything the routes use from outside, injected so tests run without Postgres or Polar. */
export interface AppDeps {
  /** Readiness probe for the database. */
  pingDb: () => Promise<boolean>;
  db: Kysely<Database>;
  /** better-auth's request handler (/api/auth/*) and session lookup. */
  auth: { handler: (req: Request) => Promise<Response>; session: (headers: Headers) => Promise<SessionUser | null> };
  /**
   * Sales are open: sign-in, accounts, the catalog, checkout and entitlement tokens are served.
   * Off, those routes don't exist (404); relay credentials, health and webhooks stay.
   */
  store: boolean;
  shop: Shop;
  /** Coin bundles and item prices in coins (`store-prices.json`). */
  prices: PriceList;
  /** Null when no entitlement key is configured: no tokens. */
  signer: TokenSigner | null;
  turn: TurnConfig;
  /** Polar's webhook secret; empty refuses webhooks. */
  webhookSecret: string;
  publicUrl: string;
  proxyHops: number;
  /** Milliseconds; tests pin it. */
  now?: () => number;
}

/** {@link AppDeps} as the routes get them from `createApp`: the clock filled in. */
export type Deps = AppDeps & { now: () => number };
