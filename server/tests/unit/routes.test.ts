import "../setup-env";
import { describe, expect, test } from "bun:test";
import { Webhook } from "standardwebhooks";
import { CODES_PER_EMAIL_PER_HOUR, createApp } from "../../src/app";
import { TOKENS_PER_MINUTE } from "../../src/routes/account";
import { CHECKOUTS_PER_MINUTE } from "../../src/routes/store";
import { FakeShop, TEST_USER_HEADER, testDeps } from "../fakes";

const signedIn = { [TEST_USER_HEADER]: "u1", "content-type": "application/json" };
const KEY = "ab".repeat(32);

describe("routes that need an account", () => {
  const app = createApp(testDeps());
  const cases: [string, string, unknown?][] = [
    ["GET", "/api/me"],
    ["DELETE", "/api/me"],
    ["POST", "/api/me/portal"],
    ["POST", "/api/checkout", { productId: "prod_1" }],
    ["POST", "/api/buy", { item: "back-ember" }],
    ["POST", "/api/entitlements/token", { key: KEY, items: ["back-ember"] }],
  ];
  for (const [method, path, body] of cases) {
    test(`${method} ${path} refuses a guest`, async () => {
      const res = await app.request(path, {
        method,
        headers: { "content-type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      expect(res.status).toBe(401);
    });
  }
});

describe("store", () => {
  test("lists the catalog and whether the store is open", async () => {
    const res = await createApp(testDeps()).request("/api/catalog");
    expect(await res.json()).toEqual({
      open: true,
      products: [{ productId: "prod_1", item: "coins-500", name: "500 coins", price: 499, currency: "eur" }],
      bundles: { "coins-500": 500 },
      coins: { "back-ember": 200, "table-felt": 300 },
    });
  });

  test("checkout sends the buyer to the merchant with their account and a return link", async () => {
    const shop = new FakeShop();
    const res = await createApp(testDeps({ shop })).request("/api/checkout", {
      method: "POST",
      headers: signedIn,
      body: JSON.stringify({ productId: "prod_1" }),
    });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { url: string }).url).toContain("prod_1");
    expect(shop.checkouts[0]).toMatchObject({ userId: "u1", successUrl: "http://localhost:5180/account?checkout={CHECKOUT_ID}" });
  });

  test("checkout refuses unknown products and a closed store", async () => {
    const unknown = await createApp(testDeps()).request("/api/checkout", {
      method: "POST",
      headers: signedIn,
      body: JSON.stringify({ productId: "prod_nope" }),
    });
    expect(unknown.status).toBe(404);
    const shop = new FakeShop();
    shop.open = false;
    const closed = await createApp(testDeps({ shop })).request("/api/checkout", {
      method: "POST",
      headers: signedIn,
      body: JSON.stringify({ productId: "prod_1" }),
    });
    expect(closed.status).toBe(503);
  });
});

describe("per-account limits", () => {
  test("checkouts and tokens are rate-limited per account", async () => {
    const app = createApp(testDeps());
    const checkout = () =>
      app.request("/api/checkout", { method: "POST", headers: signedIn, body: JSON.stringify({ productId: "prod_1" }) });
    for (let i = 0; i < CHECKOUTS_PER_MINUTE; i++) expect((await checkout()).status).toBe(200);
    expect((await checkout()).status).toBe(429);
    // No signing key: each allowed request gets as far as "no tokens here" (503).
    const unsigned = createApp(testDeps({ signer: null }));
    const token = () =>
      unsigned.request("/api/entitlements/token", { method: "POST", headers: signedIn, body: JSON.stringify({ key: KEY, items: ["back-ember"] }) });
    for (let i = 0; i < TOKENS_PER_MINUTE; i++) expect((await token()).status).toBe(503);
    expect((await token()).status).toBe(429);
  });
});

describe("sign-in codes", () => {
  test("are limited per email address, whatever the sender's address", async () => {
    const app = createApp(testDeps());
    const send = (email: string, ip: string) =>
      app.request("/api/auth/email-otp/send-verification-otp", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": ip },
        body: JSON.stringify({ email, type: "sign-in" }),
      });
    for (let i = 0; i < CODES_PER_EMAIL_PER_HOUR; i++) expect((await send("Ana@Example.test", `10.0.0.${i}`)).status).toBe(200);
    expect((await send(" ana@example.test", "10.0.1.1")).status).toBe(429);
    expect((await send("bo@example.test", "10.0.1.1")).status).toBe(200);
  });
});

describe("entitlement tokens", () => {
  test("refuse a malformed seat key or item", async () => {
    const res = await createApp(testDeps()).request("/api/entitlements/token", {
      method: "POST",
      headers: signedIn,
      body: JSON.stringify({ key: "nope", items: [] }),
    });
    expect(res.status).toBe(400);
    const odd = await createApp(testDeps()).request("/api/entitlements/token", {
      method: "POST",
      headers: signedIn,
      body: JSON.stringify({ key: KEY, items: ["Not An Item"] }),
    });
    expect(odd.status).toBe(400);
  });

  test("are not issued without a signing key", async () => {
    const res = await createApp(testDeps({ signer: null })).request("/api/entitlements/token", {
      method: "POST",
      headers: signedIn,
      body: JSON.stringify({ key: KEY, items: ["back-ember"] }),
    });
    expect(res.status).toBe(503);
  });
});

describe("TURN credentials", () => {
  test("are coturn REST credentials that expire after the TTL", async () => {
    const res = await createApp(testDeps()).request("/api/turn");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = (await res.json()) as { iceServers: { username: string; credential: string; urls: string[] }[]; expiresAt: number };
    expect(body.expiresAt).toBe(1_700_003_600);
    expect(body.iceServers[0]?.username).toMatch(/^1700003600:[0-9a-f]{12}$/);
    expect(body.iceServers[0]?.urls).toEqual(["turn:turn.example.test:3478"]);
  });

  test("are empty without a secret", async () => {
    const app = createApp(testDeps({ turn: { secret: "", urls: ["turn:x"], ttlSecs: 3600 } }));
    expect(((await (await app.request("/api/turn")).json()) as { iceServers: unknown[] }).iceServers).toEqual([]);
  });

  test("are rate-limited per client address", async () => {
    const app = createApp(testDeps());
    const from = (ip: string) => app.request("/api/turn", { headers: { "x-forwarded-for": `spoofed, ${ip}` } });
    for (let i = 0; i < 30; i++) expect((await from("203.0.113.7")).status).toBe(200);
    expect((await from("203.0.113.7")).status).toBe(429);
    expect((await from("203.0.113.8")).status).toBe(200);
  });
});

describe("Polar webhooks", () => {
  test("refuse a bad signature before touching the database", async () => {
    const app = createApp(testDeps());
    const body = JSON.stringify({ type: "order.paid", data: {} });
    const wrong = new Webhook(Buffer.from("not-the-secret").toString("base64"));
    const headers = {
      "webhook-id": "msg_1",
      "webhook-timestamp": String(Math.floor(Date.now() / 1000)),
      "webhook-signature": wrong.sign("msg_1", new Date(), body),
    };
    const res = await app.request("/api/webhooks/polar", { method: "POST", headers, body });
    expect(res.status).toBe(401);
    const unsigned = await app.request("/api/webhooks/polar", { method: "POST", body });
    expect(unsigned.status).toBe(401);
  });

  test("are refused when no secret is configured", async () => {
    const res = await createApp(testDeps({ webhookSecret: "" })).request("/api/webhooks/polar", { method: "POST", body: "{}" });
    expect(res.status).toBe(503);
  });
});

describe("with sales off (STORE=false)", () => {
  const app = createApp(testDeps({ store: false }));
  const gone: [string, string, unknown?][] = [
    ["GET", "/api/auth/get-session"],
    ["POST", "/api/auth/email-otp/send-verification-otp", { email: "a@example.test" }],
    ["GET", "/api/me"],
    ["DELETE", "/api/me"],
    ["POST", "/api/me/portal"],
    ["GET", "/api/catalog"],
    ["POST", "/api/checkout", { productId: "prod_1" }],
    ["POST", "/api/buy", { item: "back-ember" }],
    ["POST", "/api/entitlements/token", { key: KEY, items: ["back-ember"] }],
  ];
  for (const [method, path, body] of gone) {
    test(`${method} ${path} doesn't exist, even signed in`, async () => {
      const res = await app.request(path, {
        method,
        headers: signedIn,
        body: body ? JSON.stringify(body) : undefined,
      });
      expect(res.status).toBe(404);
    });
  }

  test("relay credentials, health and webhooks still answer", async () => {
    expect((await app.request("/api/turn")).status).toBe(200);
    expect((await app.request("/healthz")).status).toBe(200);
    expect((await app.request("/readyz")).status).toBe(200);
    // Reached (an unsigned delivery is refused), not missing.
    const hook = await app.request("/api/webhooks/polar", { method: "POST", body: "{}" });
    expect(hook.status).toBe(401);
  });
});
