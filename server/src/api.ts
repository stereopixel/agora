import { createApp } from "./app";
import { auth, sessionUser } from "./auth";
import { loadPrices } from "./billing/prices";
import { PolarShop } from "./billing/shop";
import { db, pingDb, pool } from "./db";
import env from "./env";
import { Ed25519Key } from "./lib/ed25519";
import { checkServerKeys, TokenSigner } from "./lib/entitlements";
import { logger } from "./logger";

const signer = env.ENTITLEMENT_KEY
  ? new TokenSigner(env.ENTITLEMENT_KID, new Ed25519Key(env.ENTITLEMENT_KEY))
  : null;
// Refuse to start with a key peers won't trust: every token would be silently ignored.
checkServerKeys(env.ENTITLEMENT_KEYS, signer);
if (!signer) logger.warn({ event: "api.no_entitlement_key", note: "no entitlement tokens will be issued" });

const shop = new PolarShop(env.POLAR_ACCESS_TOKEN, env.POLAR_SERVER);

const app = createApp({
  pingDb,
  db,
  store: env.STORE,
  auth: { handler: (req) => auth.handler(req), session: sessionUser },
  shop,
  prices: await loadPrices(),
  signer,
  turn: {
    secret: env.TURN_SECRET,
    urls: env.TURN_URLS.split(",").map((s) => s.trim()).filter(Boolean),
    ttlSecs: env.TURN_TTL,
  },
  webhookSecret: env.POLAR_WEBHOOK_SECRET,
  publicUrl: env.PUBLIC_URL,
  proxyHops: env.PROXY_HOPS,
});
const server = Bun.serve({ port: env.PORT, fetch: app.fetch });
logger.info({ event: "api.start", port: server.port, sales: env.STORE, polar: env.POLAR_SERVER, catalog: shop.open });

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    logger.info({ event: "api.stop", signal });
    await server.stop();
    await pool.end();
    process.exit(0);
  });
}
