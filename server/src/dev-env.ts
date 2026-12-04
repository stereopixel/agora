// Prints .env.example with fresh development secrets filled in: `bun run src/dev-env.ts > ../.env`.
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Ed25519Key } from "./lib/ed25519";

const seed = randomBytes(32).toString("hex");
const pk = new Ed25519Key(seed).publicHex;
const fill: Record<string, string> = {
  BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
  TURN_SECRET: "agora-dev-turn-secret",
  ENTITLEMENT_KEY: seed,
  ENTITLEMENT_KEYS: `'[{"kid":"k1","pk":"${pk}"}]'`, // single-quoted: `just` strips bare inner quotes
};
const example = readFileSync(path.join(import.meta.dir, "../../.env.example"), "utf8");
process.stdout.write(
  example.replace(/^([A-Z_]+)=(.*)$/gm, (line, key: string, value: string) =>
    key in fill && (value === "" || value === "[]") ? `${key}=${fill[key]}` : line,
  ),
);
