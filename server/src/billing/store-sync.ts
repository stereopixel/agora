/**
 * Keeps the merchant's products in step with what money buys: every coin bundle in
 * store-prices.json is a one-time Polar product whose `metadata.item` names it. Items are bought
 * with coins, here, so they aren't Polar products; their coin prices are checked against the web
 * build's catalog: every paid skin and pack priced, nothing priced that the catalog doesn't sell. Planning is pure (tested
 * without Polar); `store:sync` (src/store-sync.ts) runs it against a Polar organization.
 * It never deletes or archives anything: a product we no longer sell is only reported.
 */

/** The catalog as `web/scripts/catalog-json.ts` prints it. */
export interface Catalog {
  skins: { id: string; game: string; slot?: { hint: string; label: string }; name: string; free: boolean }[];
  packs: { id: string; game: string; name: string; blurb: string; skins: string[] }[];
}

import type { PriceList } from "./prices";

/** A product as it should be. */
export interface Want {
  item: string;
  name: string;
  description: string;
  price: number;
  currency: string;
}

/** A product as Polar has it (unarchived, one-time). */
export interface Have {
  id: string;
  item: string | null;
  name: string;
  description: string | null;
  /** The fixed price, if it has exactly that. */
  price: { amount: number; currency: string } | null;
}

export type Step =
  | { kind: "create"; want: Want }
  | { kind: "update"; id: string; want: Want; changes: ("name" | "description" | "price")[] }
  | { kind: "ok"; id: string; item: string };

export interface Plan {
  steps: Step[];
  /** Things a person should look at; nothing is done about them. */
  warnings: string[];
}

/** What every bundle should look like on the merchant's side, and what's wrong with the prices. */
export function wanted(catalog: Catalog, prices: PriceList): { want: Want[]; problems: string[] } {
  const problems: string[] = [];
  const sold = new Set([...catalog.skins.filter((x) => !x.free).map((s) => s.id), ...catalog.packs.map((p) => p.id)]);
  for (const item of sold) if (prices.coins[item] === undefined) problems.push(`no coin price for ${item} in store-prices.json`);
  for (const item of Object.keys(prices.coins))
    if (!sold.has(item)) problems.push(`store-prices.json prices ${item}, which the catalog doesn't sell`);
  const want = Object.entries(prices.bundles).map(([item, b]) => ({
    item,
    name: `${b.coins.toLocaleString("en")} coins`,
    description: `${b.coins.toLocaleString("en")} coins to spend on looks in the shop. Cosmetic only.`,
    price: b.price,
    currency: prices.currency,
  }));
  return { want, problems };
}

/** Steps that make Polar match `want`. */
export function plan(want: Want[], have: Have[]): Plan {
  const steps: Step[] = [];
  const warnings: string[] = [];
  const byItem = new Map<string, Have[]>();
  for (const h of have) {
    if (!h.item) continue;
    byItem.set(h.item, [...(byItem.get(h.item) ?? []), h]);
  }
  const wantedItems = new Set(want.map((w) => w.item));
  for (const [item, hs] of byItem) {
    if (hs.length > 1)
      warnings.push(`${item} is sold by ${hs.length} products (${hs.map((h) => h.id).join(", ")}); archive all but one`);
    if (!wantedItems.has(item))
      warnings.push(`${hs[0]!.id} sells ${item}, which this build doesn't know; its buyers see nothing`);
  }
  for (const w of want) {
    const h = byItem.get(w.item)?.[0];
    if (!h) {
      steps.push({ kind: "create", want: w });
      continue;
    }
    const changes: ("name" | "description" | "price")[] = [];
    if (h.name !== w.name) changes.push("name");
    if ((h.description ?? "") !== w.description) changes.push("description");
    if (!h.price || h.price.amount !== w.price || h.price.currency.toLowerCase() !== w.currency.toLowerCase())
      changes.push("price");
    steps.push(changes.length ? { kind: "update", id: h.id, want: w, changes } : { kind: "ok", id: h.id, item: w.item });
  }
  return { steps, warnings };
}
