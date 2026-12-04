/**
 * Keeps the merchant's products in step with the web build's skin catalog: every paid skin and
 * every pack is a one-time Polar product whose `metadata.item` names it. Planning is pure (tested
 * without Polar); `store:sync` (src/store-sync.ts) runs it against a Polar organization.
 * It never deletes or archives anything: a product we no longer sell is only reported.
 */

/** The catalog as `web/scripts/catalog-json.ts` prints it. */
export interface Catalog {
  skins: { id: string; game: string; slot?: { hint: string; label: string }; name: string; free: boolean }[];
  packs: { id: string; game: string; name: string; blurb: string; skins: string[] }[];
}

/** `server/store-prices.json`: item → minor units. */
export interface PriceList {
  currency: string;
  prices: Record<string, number>;
}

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

/** What every sold item should look like on the merchant's side. */
export function wanted(catalog: Catalog, prices: PriceList): { want: Want[]; problems: string[] } {
  const problems: string[] = [];
  const want: Want[] = [];
  const priced = (item: string) => {
    const p = prices.prices[item];
    if (p === undefined) problems.push(`no price for ${item} in store-prices.json`);
    else if (!Number.isInteger(p) || p < 50) problems.push(`${item}: price ${p} isn't a whole amount of at least 50`);
    return p;
  };
  const sold = new Set<string>();
  for (const s of catalog.skins.filter((x) => !x.free)) {
    sold.add(s.id);
    const price = priced(s.id);
    const what = s.slot ? s.slot.label.replace(/s$/, "").toLowerCase() : "look";
    if (price !== undefined)
      want.push({
        item: s.id,
        name: `${s.game}: ${s.name} ${what}`,
        description: `${s.slot?.hint ?? "A look"} in ${s.game}. Cosmetic only; everyone at your table sees it.`,
        price,
        currency: prices.currency,
      });
  }
  for (const p of catalog.packs) {
    sold.add(p.id);
    const price = priced(p.id);
    if (price !== undefined)
      want.push({
        item: p.id,
        name: `${p.game}: ${p.name} pack`,
        description: `${p.blurb} Cosmetic only; everyone at your table sees it.`,
        price,
        currency: prices.currency,
      });
  }
  for (const item of Object.keys(prices.prices))
    if (!sold.has(item)) problems.push(`store-prices.json prices ${item}, which the catalog doesn't sell`);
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
