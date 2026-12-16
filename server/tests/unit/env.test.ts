import "../setup-env";
import { describe, expect, test } from "bun:test";
import { EnvSchema } from "../../src/env";

/** A production deploy with sales off: everything playing needs, nothing selling needs. */
const launch = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://agora:p4ssw0rd-0123456789@db:5432/agora",
  PUBLIC_URL: "https://agora.example",
  BETTER_AUTH_SECRET: "s".repeat(32),
  ENTITLEMENT_KEY: "ab".repeat(32),
  TURN_SECRET: "t".repeat(32),
};
const selling = {
  ...launch,
  STORE: "true",
  EMAIL_MODE: "smtp",
  SMTP_HOST: "smtp.example",
  POLAR_ACCESS_TOKEN: "polar_oat_x",
  POLAR_WEBHOOK_SECRET: "whsec_x",
  POLAR_SERVER: "production",
};
const problems = (env: Record<string, string>) => {
  const r = EnvSchema.safeParse(env);
  return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
};

describe("production settings", () => {
  test("sales off needs no email or Polar, and is the default", () => {
    expect(problems(launch)).toEqual([]);
    expect(EnvSchema.parse(launch).STORE).toBe(false);
  });

  test("STORE=demo boots with sales off at the server (the shop runs in each browser)", () => {
    expect(problems({ ...launch, STORE: "demo" })).toEqual([]);
    expect(EnvSchema.parse({ ...launch, STORE: "demo" }).STORE).toBe(false);
  });

  test("sales off still refuses dev-grade basics", () => {
    expect(problems({ ...launch, PUBLIC_URL: "http://agora.example" })).toEqual(["PUBLIC_URL"]);
    expect(problems({ ...launch, ENTITLEMENT_KEY: "" })).toEqual(["ENTITLEMENT_KEY"]);
    expect(problems({ ...launch, TURN_SECRET: "short" })).toEqual(["TURN_SECRET"]);
    expect(problems({ ...launch, DATABASE_URL: "postgres://agora:agora@db:5432/agora" })).toEqual(["DATABASE_URL"]);
    expect(problems({ ...launch, DATABASE_URL: "postgres://agora@db:5432/agora" })).toEqual(["DATABASE_URL"]);
  });

  test("selling needs real email and real Polar", () => {
    expect(problems(selling)).toEqual([]);
    expect(problems({ ...launch, STORE: "true" }).sort()).toEqual(
      ["EMAIL_MODE", "POLAR_ACCESS_TOKEN", "POLAR_SERVER", "POLAR_WEBHOOK_SECRET", "SMTP_HOST"].sort(),
    );
    expect(problems({ ...selling, POLAR_SERVER: "sandbox" })).toEqual(["POLAR_SERVER"]);
  });
});
