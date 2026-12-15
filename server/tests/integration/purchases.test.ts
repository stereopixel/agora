// Against Postgres (`just db`: the agora_test database, migrated). Real better-auth sign-in by
// emailed code, real signed webhooks, the real database; only Polar's API is faked.
import "../setup-env";
import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { sql } from "kysely";
import { Webhook } from "standardwebhooks";
import { createApp } from "../../src/app";
import { auth, sessionUser } from "../../src/auth";
import { db, pool } from "../../src/db";
import { testDeps } from "../fakes";

const SECRET = "whsec-integration";
const app = createApp(testDeps({ db, auth: { handler: (r) => auth.handler(r), session: sessionUser }, webhookSecret: SECRET }));
const KEY = "cd".repeat(32);

async function signIn(email: string): Promise<{ cookie: string; id: string }> {
  const otp = await auth.api.createVerificationOTP({ body: { email, type: "sign-in" } });
  const res = await auth.api.signInEmailOTP({ body: { email, otp }, asResponse: true });
  expect(res.status).toBe(200);
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const me = await call("GET", "/api/me", cookie);
  return { cookie, id: ((await me.json()) as { user: { id: string } }).user.id };
}

function call(method: string, path: string, cookie?: string, body?: unknown) {
  return app.request(path, {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

let delivery = 0;
async function webhook(type: string, data: unknown, id = `msg_${++delivery}`) {
  const body = JSON.stringify({ type, timestamp: new Date().toISOString(), data });
  const signer = new Webhook(Buffer.from(SECRET).toString("base64"));
  const res = await app.request("/api/webhooks/polar", {
    method: "POST",
    headers: {
      "webhook-id": id,
      "webhook-timestamp": String(Math.floor(Date.now() / 1000)),
      "webhook-signature": signer.sign(id, new Date(), body),
    },
    body,
  });
  return { status: res.status, outcome: ((await res.json()) as { outcome: string }).outcome, id };
}

/** Polar's order payload (snake_case on the wire), with only what we read. */
const order = (id: string, userId: string | null, status = "paid", item: string | null = "back-ember") => ({
  id,
  status,
  total_amount: 199,
  currency: "eur",
  product_id: "prod_1",
  product: { id: "prod_1", metadata: item ? { item } : {} },
  customer: { external_id: userId },
  metadata: {},
});

const items = async (cookie: string) => ((await (await call("GET", "/api/me", cookie)).json()) as { items: string[] }).items;

beforeEach(async () => {
  await sql`truncate "user", orders, entitlements, coin_ledger, webhook_deliveries, verification cascade`.execute(db);
});
afterAll(() => pool.end());

describe("purchases", () => {
  test("a code can be asked for through the API (the per-address limit reads the body first)", async () => {
    const res = await call("POST", "/api/auth/email-otp/send-verification-otp", undefined, { email: "cy@example.test", type: "sign-in" });
    expect(res.status).toBe(200);
    const { rows } = await sql<{ n: number }>`select count(*)::int as n from verification`.execute(db);
    expect(rows[0]?.n).toBe(1);
  });

  test("a code signs you in and creates the account, with nothing bought yet", async () => {
    const { cookie } = await signIn("ana@example.test");
    const me = (await (await call("GET", "/api/me", cookie)).json()) as { user: { email: string }; items: string[]; orders: unknown[] };
    expect(me.user.email).toBe("ana@example.test");
    expect(me.items).toEqual([]);
    expect(me.orders).toEqual([]);
  });

  test("a paid order grants its item once, however often it is delivered", async () => {
    const { cookie, id } = await signIn("ana@example.test");
    const first = await webhook("order.paid", order("ord_1", id));
    expect(first).toMatchObject({ status: 202, outcome: "applied" });
    const again = await webhook("order.paid", order("ord_1", id), first.id);
    expect(again.outcome).toBe("duplicate");
    expect(await items(cookie)).toEqual(["back-ember"]);
    const rows = await db.selectFrom("entitlements").selectAll().execute();
    expect(rows).toHaveLength(1);
    const me = (await (await call("GET", "/api/me", cookie)).json()) as { orders: { id: string; status: string }[] };
    expect(me.orders).toMatchObject([{ id: "ord_1", status: "paid" }]);
  });

  test("the token carries only what you own and asked for, names no account, and a refund takes it back", async () => {
    const { cookie, id } = await signIn("ana@example.test");
    await webhook("order.paid", order("ord_1", id));
    const res = await call("POST", "/api/entitlements/token", cookie, { key: KEY, items: ["back-ember", "table-felt"] });
    const tok = (await res.json()) as { token: string; items: string[] };
    expect(tok.items).toEqual(["back-ember"]);
    const claims = JSON.parse(Buffer.from(tok.token.split(".")[0] ?? "", "base64url").toString());
    expect(claims).toEqual({ kid: expect.any(String), key: KEY, items: ["back-ember"] });
    expect(JSON.stringify(claims)).not.toContain(id);
    const unasked = await call("POST", "/api/entitlements/token", cookie, { key: KEY, items: ["table-felt"] });
    expect(((await unasked.json()) as { items: string[] }).items).toEqual([]);

    expect((await webhook("order.refunded", order("ord_1", id, "refunded"))).outcome).toBe("applied");
    expect(await items(cookie)).toEqual([]);
    const after = (await (await call("POST", "/api/entitlements/token", cookie, { key: KEY, items: ["back-ember"] })).json()) as { items: string[] };
    expect(after.items).toEqual([]);
    const row = await db.selectFrom("orders").selectAll().where("id", "=", "ord_1").executeTakeFirstOrThrow();
    expect(row.status).toBe("refunded");
  });

  test("a refund delivered before its payment still wins", async () => {
    const { cookie, id } = await signIn("ana@example.test");
    expect((await webhook("order.refunded", order("ord_1", id, "refunded"))).outcome).toBe("applied");
    expect((await webhook("order.paid", order("ord_1", id))).outcome).toBe("applied");
    expect(await items(cookie)).toEqual([]);
    const row = await db.selectFrom("orders").selectAll().where("id", "=", "ord_1").executeTakeFirstOrThrow();
    expect(row.status).toBe("refunded");
  });

  test("a partial refund keeps the item", async () => {
    const { cookie, id } = await signIn("ana@example.test");
    await webhook("order.paid", order("ord_1", id));
    await webhook("order.refunded", order("ord_1", id, "partially_refunded"));
    expect(await items(cookie)).toEqual(["back-ember"]);
  });

  test("an order for nobody we know is recorded but grants nothing", async () => {
    expect((await webhook("order.paid", order("ord_9", "no-such-user"))).outcome).toBe("applied");
    const row = await db.selectFrom("orders").selectAll().where("id", "=", "ord_9").executeTakeFirstOrThrow();
    expect(row.user_id).toBeNull();
    expect(await db.selectFrom("entitlements").selectAll().execute()).toHaveLength(0);
  });

  test("a product without an item is acknowledged but not recorded, so a fixed redelivery still counts", async () => {
    const { cookie, id } = await signIn("ana@example.test");
    const bad = await webhook("order.paid", order("ord_1", id, "paid", null));
    expect(bad).toMatchObject({ status: 202, outcome: "unusable" });
    expect(await db.selectFrom("webhook_deliveries").selectAll().execute()).toHaveLength(0);
    expect((await webhook("order.paid", order("ord_1", id), bad.id)).outcome).toBe("applied");
    expect(await items(cookie)).toEqual(["back-ember"]);
  });

  test("other events are acknowledged and ignored", async () => {
    expect((await webhook("checkout.created", { id: "c1" })).outcome).toBe("ignored");
  });

  test("deleting the account removes the sign-in and what it owned, and keeps the order anonymised", async () => {
    const { cookie, id } = await signIn("ana@example.test");
    await webhook("order.paid", order("ord_1", id));
    expect((await call("DELETE", "/api/me", cookie)).status).toBe(204);
    expect((await call("GET", "/api/me", cookie)).status).toBe(401);
    expect(await db.selectFrom("entitlements").selectAll().execute()).toHaveLength(0);
    const sessions = await sql<{ count: string }>`select count(*) from session`.execute(db);
    expect(Number(sessions.rows[0]?.count)).toBe(0);
    const row = await db.selectFrom("orders").selectAll().where("id", "=", "ord_1").executeTakeFirstOrThrow();
    expect(row.user_id).toBeNull();
  });
});

const me = async (cookie: string) =>
  (await (await call("GET", "/api/me", cookie)).json()) as { items: string[]; coins: number };

describe("coins", () => {
  test("a bundle's order credits its coins once, and its refund takes them back", async () => {
    const { cookie, id } = await signIn("ana@example.test");
    const first = await webhook("order.paid", order("ord_c", id, "paid", "coins-500"));
    await webhook("order.paid", order("ord_c", id, "paid", "coins-500"), first.id);
    await webhook("order.paid", order("ord_c", id, "paid", "coins-500"));
    expect(await me(cookie)).toMatchObject({ coins: 500, items: [] });
    await webhook("order.refunded", order("ord_c", id, "refunded", "coins-500"));
    await webhook("order.refunded", order("ord_c", id, "refunded", "coins-500"));
    expect((await me(cookie)).coins).toBe(0);
  });

  test("coins buy an item once; not enough coins or an unknown item buys nothing", async () => {
    const { cookie, id } = await signIn("ana@example.test");
    const broke = await call("POST", "/api/buy", cookie, { item: "back-ember" });
    expect(broke.status).toBe(402);
    expect(await broke.json()).toMatchObject({ coins: 0 });
    await webhook("order.paid", order("ord_c", id, "paid", "coins-500"));
    const bought = await call("POST", "/api/buy", cookie, { item: "back-ember" });
    expect(bought.status).toBe(200);
    expect(await bought.json()).toEqual({ item: "back-ember", coins: 300 });
    expect(await me(cookie)).toMatchObject({ coins: 300, items: ["back-ember"] });
    expect((await call("POST", "/api/buy", cookie, { item: "back-ember" })).status).toBe(409);
    expect((await call("POST", "/api/buy", cookie, { item: "nope" })).status).toBe(404);
    // an id that is also a name on every object is not for sale either
    expect((await call("POST", "/api/buy", cookie, { item: "constructor" })).status).toBe(404);
    const row = await db.selectFrom("orders").selectAll().where("currency", "=", "coins").executeTakeFirstOrThrow();
    expect(row).toMatchObject({ item: "back-ember", amount: 200, status: "paid" });
  });

  test("two purchases at once can't spend the same coins", async () => {
    const { cookie, id } = await signIn("ana@example.test");
    await webhook("order.paid", order("ord_c", id, "paid", "coins-500"));
    const res = await Promise.all([
      call("POST", "/api/buy", cookie, { item: "table-felt" }),
      call("POST", "/api/buy", cookie, { item: "table-felt" }),
      call("POST", "/api/buy", cookie, { item: "back-ember" }),
    ]);
    expect(res.map((r) => r.status).sort()).toEqual([200, 200, 409]);
    expect(await me(cookie)).toMatchObject({ coins: 0, items: ["back-ember", "table-felt"] });
  });

  test("deleting the account takes its coins with it", async () => {
    const { cookie, id } = await signIn("ana@example.test");
    await webhook("order.paid", order("ord_c", id, "paid", "coins-500"));
    await call("POST", "/api/buy", cookie, { item: "back-ember" });
    expect((await call("DELETE", "/api/me", cookie)).status).toBe(204);
    expect(await db.selectFrom("coin_ledger").selectAll().execute()).toHaveLength(0);
  });
});
