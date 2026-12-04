import { createPrivateKey, createPublicKey, sign as edSign, type KeyObject } from "node:crypto";

// PKCS#8 wrapping of a raw 32-byte Ed25519 seed (RFC 8410).
const PKCS8_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");

/** An Ed25519 key from its 32-byte seed: the same seed gives the same key as the Rust side. */
export class Ed25519Key {
  readonly #key: KeyObject;
  /** Raw 32-byte public key, hex. */
  readonly publicHex: string;

  constructor(seedHex: string) {
    const seed = Buffer.from(seedHex, "hex");
    if (seed.length !== 32) throw new Error("an Ed25519 seed is 32 bytes");
    this.#key = createPrivateKey({ key: Buffer.concat([PKCS8_PREFIX, seed]), format: "der", type: "pkcs8" });
    const spki = createPublicKey(this.#key).export({ format: "der", type: "spki" });
    this.publicHex = Buffer.from(spki.subarray(spki.length - 32)).toString("hex");
  }

  sign(message: Uint8Array): Buffer {
    return edSign(null, message, this.#key);
  }
}
