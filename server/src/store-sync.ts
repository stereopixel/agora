/**
 * `bun run store:sync [--apply]`: makes the Polar organization behind POLAR_ACCESS_TOKEN (on
 * POLAR_SERVER) sell exactly store-prices.json's coin bundles, after checking its coin prices
 * cover what the web build's catalog sells.
 * Without --apply it only prints the plan. It never deletes or archives a product.
 */
import { Polar } from "@polar-sh/sdk";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { config } from "dotenv";
import { listProducts } from "./billing/shop";
import { loadPrices } from "./billing/prices";
import { plan, wanted, type Catalog, type Have } from "./billing/store-sync";

config({ path: path.join(import.meta.dir, "../../.env"), quiet: true });
const apply = process.argv.includes("--apply");
const token = process.env.POLAR_ACCESS_TOKEN ?? "";
const server = process.env.POLAR_SERVER === "production" ? "production" : "sandbox";
if (!token) {
  console.error("store:sync: set POLAR_ACCESS_TOKEN (and POLAR_SERVER) first");
  process.exit(1);
}

const web = path.join(import.meta.dir, "../../web");
const printed = spawnSync("bun", ["--preload", "./scripts/bun-lib-resolve.ts", "scripts/catalog-json.ts"], {
  cwd: web,
  encoding: "utf8",
});
if (printed.status !== 0) {
  console.error(`store:sync: couldn't read the web catalog:\n${printed.stderr}`);
  process.exit(1);
}
const catalog = JSON.parse(printed.stdout) as Catalog;
const prices = await loadPrices();

const { want, problems } = wanted(catalog, prices);
if (problems.length) {
  console.error(`store:sync: fix these first:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}

const polar = new Polar({ accessToken: token, server });
const listed = await listProducts(polar).catch((e: Error) => {
  console.error(`store:sync: Polar ${server} refused: ${e.message} (check the token and POLAR_SERVER)`);
  process.exit(1);
});
// A product with several fixed prices has no one price to compare.
const have: Have[] = listed.map(({ prices, ...p }) => ({ ...p, price: (prices.length === 1 && prices[0]) || null }));

const { steps, warnings } = plan(want, have);
const money = (n: number, c: string) => `${(n / 100).toFixed(2)} ${c.toUpperCase()}`;
console.log(`Polar ${server}: ${have.length} products; store-prices.json sells ${want.length} coin bundles.`);
for (const s of steps) {
  if (s.kind === "ok") console.log(`  ok      ${s.item}`);
  if (s.kind === "create") console.log(`  create  ${s.want.item}  "${s.want.name}"  ${money(s.want.price, s.want.currency)}`);
  if (s.kind === "update") console.log(`  update  ${s.want.item}  (${s.changes.join(", ")})  ${s.id}`);
}
for (const w of warnings) console.log(`  warning ${w}`);

const todo = steps.filter((s) => s.kind !== "ok");
if (!apply) {
  console.log(todo.length ? `\n${todo.length} to change; run with --apply to do it.` : "\nNothing to change.");
  process.exit(0);
}
for (const s of todo) {
  const price = { amountType: "fixed" as const, priceAmount: s.want.price, priceCurrency: s.want.currency as "eur" };
  if (s.kind === "create") {
    const p = await polar.products.create({
      name: s.want.name,
      description: s.want.description,
      prices: [price],
      metadata: { item: s.want.item },
      recurringInterval: null,
    });
    console.log(`created ${s.want.item} → ${p.id}`);
  } else if (s.kind === "update") {
    await polar.products.update({
      id: s.id,
      productUpdate: {
        name: s.want.name,
        description: s.want.description,
        metadata: { item: s.want.item },
        ...(s.changes.includes("price") ? { prices: [price] } : {}),
      },
    });
    console.log(`updated ${s.want.item} (${s.changes.join(", ")})`);
  }
}
console.log("Done. The API's catalog cache refreshes within 5 minutes.");
