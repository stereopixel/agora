import "../setup-env";
import { describe, expect, test } from "bun:test";
import { plan, wanted, type Catalog, type Have, type PriceList } from "../../src/billing/store-sync";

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
  prices: { "hearts-back-ember": 199, "hearts-table-felt": 299, "hearts-pack-club": 399 },
};

describe("what the merchant should sell", () => {
  test("every paid skin and every pack, never a free skin", () => {
    const { want, problems } = wanted(catalog, prices);
    expect(problems).toEqual([]);
    expect(want.map((w) => w.item)).toEqual(["hearts-back-ember", "hearts-table-felt", "hearts-pack-club"]);
    expect(want[0]).toMatchObject({ name: "Hearts: Ember card back", price: 199, currency: "eur" });
    expect(want[2]!.name).toBe("Hearts: Club pack");
  });

  test("a missing, odd or stray price is a problem", () => {
    const { problems } = wanted(catalog, {
      currency: "eur",
      prices: { "hearts-back-ember": 199.5, "hearts-pack-club": 399, "hearts-back-iris": 100 },
    });
    expect(problems).toHaveLength(3);
    expect(problems.join("\n")).toContain("no price for hearts-table-felt");
    expect(problems.join("\n")).toContain("hearts-back-ember: price 199.5");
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
    const p = plan(want, [have({ item: "hearts-back-ember" })]);
    expect(p.steps.map((s) => s.kind)).toEqual(["ok", "create", "create"]);
    expect(p.warnings).toEqual([]);
  });

  test("updates a changed name or price, comparing currencies loosely", () => {
    const p = plan(want, [
      have({ item: "hearts-back-ember", name: "Old name" }),
      have({ item: "hearts-table-felt", price: { amount: 249, currency: "EUR" } }),
      have({ item: "hearts-pack-club", price: { amount: 399, currency: "EUR" } }),
    ]);
    expect(p.steps).toMatchObject([
      { kind: "update", changes: ["name"] },
      { kind: "update", changes: ["price"] },
      { kind: "ok" },
    ]);
  });

  test("warns about duplicates and unknown items, and never plans to remove anything", () => {
    const p = plan(want, [
      have({ item: "hearts-back-ember" }),
      have({ item: "hearts-back-ember", id: "prod_dup" }),
      have({ item: "back-ember", id: "prod_m7" }),
      have({ item: null, id: "prod_other" }),
    ]);
    expect(p.warnings).toHaveLength(2);
    expect(p.warnings[0]).toContain("sold by 2 products");
    expect(p.warnings[1]).toContain("prod_m7 sells back-ember");
    expect(p.steps.every((s) => s.kind !== ("delete" as string))).toBe(true);
  });
});
