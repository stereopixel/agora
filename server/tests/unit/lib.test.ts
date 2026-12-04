import "../setup-env";
import { describe, expect, test } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { verify, createPublicKey } from "node:crypto";
import { clientIp } from "../../src/lib/client-ip";
import { Ed25519Key } from "../../src/lib/ed25519";
import { checkServerKeys, TOKEN_DOMAIN } from "../../src/lib/entitlements";
import { turnCredentials } from "../../src/lib/turn";
import { SIGNING_SEED, testSigner } from "../fakes";

const FIXTURE = path.join(import.meta.dir, "../../../crates/agora_protocol/tests/fixtures/entitlement.json");

describe("Ed25519 keys from a seed", () => {
  test("match RFC 8032 test vector 1", () => {
    const k = new Ed25519Key("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60");
    expect(k.publicHex).toBe("d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a");
    expect(k.sign(new Uint8Array()).toString("hex")).toBe(
      "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b",
    );
  });
});

describe("entitlement tokens", () => {
  test("sign the domain-separated payload with the server key", () => {
    const signer = testSigner();
    const { token, claims } = signer.issue("ab".repeat(32), ["table-felt", "back-ember", "back-ember"]);
    expect(claims).toEqual({ kid: "k1", key: "ab".repeat(32), items: ["back-ember", "table-felt"] });
    const [payload = "", sig = ""] = token.split(".");
    const spki = Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(signer.publicHex, "hex")]);
    const pub = createPublicKey({ key: spki, format: "der", type: "spki" });
    const msg = Buffer.concat([TOKEN_DOMAIN, Buffer.from(payload, "base64url")]);
    expect(verify(null, msg, pub, Buffer.from(sig, "base64url"))).toBe(true);
    expect(JSON.parse(Buffer.from(payload, "base64url").toString())).toEqual(claims);
  });

  // The game (Rust, crates/agora_protocol) verifies this same token: see badge.rs. Regenerate
  // with UPDATE_FIXTURE=1 after changing the format, and bump PROTOCOL_VERSION.
  test("match the fixture the Rust verifier checks", () => {
    const signer = testSigner();
    const seat = new Ed25519Key("02".repeat(32)).publicHex;
    const { token } = signer.issue(seat, ["back-ember", "table-felt"]);
    const fixture = { serverSeed: SIGNING_SEED, kid: signer.kid, seatSeed: "02".repeat(32), token };
    if (process.env.UPDATE_FIXTURE) writeFileSync(FIXTURE, JSON.stringify(fixture, null, 2) + "\n");
    expect(JSON.parse(readFileSync(FIXTURE, "utf8"))).toEqual(fixture);
  });

  test("the server refuses to start with a key peers don't list", () => {
    const signer = testSigner();
    expect(() => checkServerKeys("[]", signer)).toThrow(/must list the signing key/);
    expect(() => checkServerKeys(`[{"kid":"k1","pk":"${"00".repeat(32)}"}]`, signer)).toThrow();
    expect(checkServerKeys(`[{"kid":"k1","pk":"${signer.publicHex}"}]`, signer)).toHaveLength(1);
    expect(checkServerKeys("[]", null)).toEqual([]);
  });
});

describe("TURN credentials", () => {
  test("are HMAC-SHA1 of the username under the shared secret (coturn REST)", () => {
    const c = turnCredentials({ secret: "turn-secret", urls: ["turn:x"], ttlSecs: 3600 }, 1_700_000_000, "abc123");
    // python3: base64(hmac.new(b'turn-secret', b'1700003600:abc123', sha1).digest())
    expect(c.iceServers[0]).toEqual({ urls: ["turn:x"], username: "1700003600:abc123", credential: "AdPZ5owBCkeoqmtcwZOeIPHkYCk=" });
  });
});

describe("client address", () => {
  test("is the entry the trusted proxies appended, never what the client sent", () => {
    const h = new Headers({ "x-forwarded-for": "1.1.1.1, 203.0.113.5, 10.0.0.2" });
    expect(clientIp(h, 1)).toBe("10.0.0.2");
    expect(clientIp(h, 2)).toBe("203.0.113.5");
    expect(clientIp(new Headers(), 1)).toBe("unknown");
    expect(clientIp(h, 0)).toBe("unknown");
  });
});
