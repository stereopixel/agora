import { z } from "zod";
import type { Ed25519Key } from "./ed25519";

/**
 * Entitlement tokens: which items an account owns, signed for one seat's signing key at one
 * table. Peers check them in the game (agora_protocol::badge), so the format here must match
 * that one byte for byte: `base64url(payload) "." base64url(sig)`, where `sig` signs
 * `TOKEN_DOMAIN ‖ payload`. A token names no account and only the items asked for, so the other
 * players learn nothing beyond what the seat shows, and nothing linking it to other tables.
 */
export const TOKEN_DOMAIN = Buffer.from("agora-ent-v1\0");

/** No expiry: the seat key is fresh for every table, so a token is good at that seat only. */
export interface Claims {
  kid: string;
  /** The seat's Ed25519 signing key, hex. */
  key: string;
  items: string[];
}

export const Hex32 = z.string().regex(/^[0-9a-f]{64}$/, "64 lowercase hex characters");
/** A skin or pack id, as the catalog names them. */
export const Item = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/);

export const ServerKeys = z.array(z.object({ kid: z.string().min(1), pk: Hex32 }));
export type ServerKeys = z.infer<typeof ServerKeys>;

export class TokenSigner {
  constructor(
    readonly kid: string,
    private readonly key: Ed25519Key,
  ) {}

  get publicHex(): string {
    return this.key.publicHex;
  }

  issue(key: string, items: string[]): { token: string; claims: Claims } {
    // Key order matters only for reproducible fixtures; the verifier parses JSON.
    const claims: Claims = { kid: this.kid, key, items: [...new Set(items)].sort() };
    const payload = Buffer.from(JSON.stringify(claims));
    const sig = this.key.sign(Buffer.concat([TOKEN_DOMAIN, payload]));
    return { token: `${payload.toString("base64url")}.${sig.toString("base64url")}`, claims };
  }
}

/** Parses `ENTITLEMENT_KEYS`; throws if it is malformed or doesn't list the signing key. */
export function checkServerKeys(json: string, signer: TokenSigner | null): ServerKeys {
  const keys = ServerKeys.parse(JSON.parse(json));
  if (signer && !keys.some((k) => k.kid === signer.kid && k.pk === signer.publicHex)) {
    throw new Error(
      `ENTITLEMENT_KEYS must list the signing key: {"kid":"${signer.kid}","pk":"${signer.publicHex}"}`,
    );
  }
  return keys;
}
