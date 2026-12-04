import { createHmac, randomBytes } from "node:crypto";

export interface TurnConfig {
  /** coturn's `static-auth-secret`; empty means no relay. */
  secret: string;
  urls: string[];
  ttlSecs: number;
}

export interface TurnCredentials {
  iceServers: { urls: string[]; username: string; credential: string }[];
  /** Unix seconds after which the credential stops working. */
  expiresAt: number;
}

/**
 * Short-lived credentials for coturn's REST API scheme (`use-auth-secret`): the username is the
 * expiry time and a random tag, the password is HMAC-SHA1 of the username under the shared
 * secret. coturn checks both without calling us, and the credential dies on its own.
 */
export function turnCredentials(cfg: TurnConfig, nowSecs: number, tag = randomBytes(6).toString("hex")): TurnCredentials {
  const expiresAt = nowSecs + cfg.ttlSecs;
  if (!cfg.secret || cfg.urls.length === 0) return { iceServers: [], expiresAt };
  const username = `${expiresAt}:${tag}`;
  const credential = createHmac("sha1", cfg.secret).update(username).digest("base64");
  return { iceServers: [{ urls: cfg.urls, username, credential }], expiresAt };
}
