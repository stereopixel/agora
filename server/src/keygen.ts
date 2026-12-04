// Prints a fresh entitlement signing key for .env: `bun run keygen [kid]`.
import { randomBytes } from "node:crypto";
import { Ed25519Key } from "./lib/ed25519";

const kid = process.argv[2] ?? `k${new Date().toISOString().slice(0, 10).replaceAll("-", "")}`;
const seed = randomBytes(32).toString("hex");
const pk = new Ed25519Key(seed).publicHex;
console.log(`ENTITLEMENT_KID=${kid}`);
console.log(`ENTITLEMENT_KEY=${seed}`);
console.log(`# Add to ENTITLEMENT_KEYS (keep a retired key listed for 7 days after rotating):`);
console.log(`ENTITLEMENT_KEYS='[{"kid":"${kid}","pk":"${pk}"}]'`); // single-quoted: `just` strips bare inner quotes
