import "../setup-env";
import { describe, expect, test } from "bun:test";
import { createApp } from "../../src/app";
import { testDeps } from "../fakes";

describe("health endpoints", () => {
  test("/healthz is always ok", async () => {
    const res = await createApp(testDeps({ pingDb: async () => false })).request("/healthz");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  test("/readyz reports the database", async () => {
    const up = await createApp(testDeps()).request("/readyz");
    expect(up.status).toBe(200);
    const down = await createApp(testDeps({ pingDb: async () => false })).request("/readyz");
    expect(down.status).toBe(503);
    expect(await down.json()).toEqual({ ok: false, db: false });
  });

  test("serves the OpenAPI document", async () => {
    const res = await createApp(testDeps()).request("/api/openapi.json");
    const doc = (await res.json()) as { paths: Record<string, unknown> };
    expect(Object.keys(doc.paths)).toEqual(
      expect.arrayContaining(["/healthz", "/readyz", "/api/catalog", "/api/checkout", "/api/me", "/api/entitlements/token", "/api/turn"]),
    );
  });
});
