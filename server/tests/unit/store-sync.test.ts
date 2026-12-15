import "../setup-env";
import { describe, expect, test } from "bun:test";
import type { PriceList } from "../../src/billing/prices";
import { plan, wanted, type Catalog, type Have } from "../../src/billing/store-sync";

const catalog: Catalog = {
  skins: [
    { id: "hearts-back-iris", game: "Hearts", slot: { label: "Card backs", hint: "The backs of your hand" }, name: "Iris", free: true },
    { id: "hearts-back-ember", game: "Hearts", slot: { label: "Card backs", hint: "The backs of your hand" }, name: "Ember", free: false },
    { id: "hearts-table-felt", game: "Hearts", slot: { label: "Tables", hint: "The felt everyone plays on" }, name: "Club felt", free: false },
  ],
  packs: [{ id: "hearts-pack-club", game: "Hearts", name: "Club", blurb: "Felt and backs.", skins: ["hearts-table-felt"] }],
};
const prices: PriceList = {
  currency: "eur",
  bundles: {
    "coins-500": { price: 499, coins: 500 },
    "coins-1100": { price: 999, coins: 1100 },
    "coins-2400": { price: 1999, coins: 2400 },
  },
  coins: { "hearts-back-ember": 200, "hearts-table-felt": 300, "hearts-pack-club": 400 },
};

describe("what the merchant should sell", () => {
  test("only the coin bundles: items are bought with coins", () => {
    const { want, problems } = wanted(catalog, prices);
    expect(problems).toEqual([]);
    expect(want.map((w) => w.item)).toEqual(["coins-500", "coins-1100", "coins-2400"]);
    expect(want[1]).toMatchObject({ name: "1,100 coins", price: 999, currency: "eur" });
  });

  test("a paid skin or pack without a coin price, or a priced item the catalog doesn't sell, is a problem", () => {
    const { problems } = wanted(catalog, { ...prices, coins: { "hearts-back-ember": 200, "hearts-pack-club": 400, "hearts-back-iris": 100 } });
    expect(problems).toHaveLength(2);
    expect(problems.join("\n")).toContain("no coin price for hearts-table-felt");
    expect(problems.join("\n")).toContain("prices hearts-back-iris, which the catalog doesn't sell");
  });
});

describe("planning the sync", () => {
  const { want } = wanted(catalog, prices);
  const have = (over: Partial<Have> & { item: string | null }): Have => {
    const w = want.find((x) => x.item === over.item);
    return {
      id: `prod_${over.item}`,
      name: w?.name ?? "x",
      description: w?.description ?? null,
      price: w ? { amount: w.price, currency: "eur" } : null,
      ...over,
    };
  };

  test("creates what's missing and leaves what matches", () => {
    const p = plan(want, [have({ item: "coins-500" })]);
    expect(p.steps.map((s) => s.kind)).toEqual(["ok", "create", "create"]);
    expect(p.warnings).toEqual([]);
  });

  test("updates a changed name or price, comparing currencies loosely", () => {
    const p = plan(want, [
      have({ item: "coins-500", name: "Old name" }),
      have({ item: "coins-1100", price: { amount: 899, currency: "EUR" } }),
      have({ item: "coins-2400", price: { amount: 1999, currency: "EUR" } }),
    ]);
    expect(p.steps).toMatchObject([
      { kind: "update", changes: ["name"] },
      { kind: "update", changes: ["price"] },
      { kind: "ok" },
    ]);
  });

  test("warns about duplicates and unknown items, and never plans to remove anything", () => {
    const p = plan(want, [
      have({ item: "coins-500" }),
      have({ item: "coins-500", id: "prod_dup" }),
      have({ item: "hearts-back-ember", id: "prod_m7" }),
      have({ item: null, id: "prod_other" }),
    ]);
    expect(p.warnings).toHaveLength(2);
    expect(p.warnings[0]).toContain("sold by 2 products");
    expect(p.warnings[1]).toContain("prod_m7 sells hearts-back-ember");
    expect(p.steps.every((s) => s.kind !== ("delete" as string))).toBe(true);
  });
});
