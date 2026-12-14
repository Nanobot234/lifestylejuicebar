/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { availabilityNeedsStore, isSoldOut, priceForStore, soldOutCartItems } from "./stores";

describe("store pricing", () => {
  test("smoothies and juices hide price until a store is chosen", () => {
    expect(priceForStore({ category: "fresh juice", price: 10 }, null)).toBeNull();
    expect(priceForStore({ category: "superfood blends", price: 10, priceManhattan: 12 }, "manhattan")).toBe(12);
    expect(priceForStore({ category: "protein blends", price: 10, priceManhattan: 12 }, "bronx")).toBe(10);
  });
  test("other items show the same price everywhere", () => {
    expect(priceForStore({ category: "sea moss", price: 25 }, null)).toBe(25);
  });
  test("sold out is tracked per store", () => {
    const p = { category: "bowls", price: 13, soldOutBronx: true, soldOutManhattan: false };
    expect(isSoldOut(p, "bronx")).toBe(true);
    expect(isSoldOut(p, "manhattan")).toBe(false);
    expect(isSoldOut(p, null)).toBe(false);
  });
  test("an item sold out at one store needs a store chosen before it can be ordered", () => {
    expect(availabilityNeedsStore({ category: "toast", price: 9, soldOutManhattan: true })).toBe(true);
    expect(availabilityNeedsStore({ category: "toast", price: 9 })).toBe(false);
    expect(availabilityNeedsStore({ category: "toast", price: 9, soldOutBronx: true, soldOutManhattan: true })).toBe(false);
  });
  test("checkout rejects cart items the chosen store has marked sold out", () => {
    const id = "11111111-2222-3333-4444-555555555555";
    const menu = [{ id, category: "fresh juice", price: 8, soldOutBronx: true, soldOutManhattan: false }];
    const cart = [{ id: `${id}-16oz-bronx`, name: "Green Juice (16oz, Bronx)" }];
    expect(soldOutCartItems(cart, menu, "bronx")).toEqual(["Green Juice (16oz, Bronx)"]);
    expect(soldOutCartItems(cart, menu, "manhattan")).toEqual([]);
    expect(soldOutCartItems([{ id, name: "Green Juice" }], [{ ...menu[0], soldOutManhattan: true }], null)).toEqual(["Green Juice"]);
  });
  test("a store price change is the price charged at that store", () => {
    const juice = { category: "cold-pressed juice", price: 10, priceBronx: 11.5, priceManhattan: null };
    expect(priceForStore(juice, "bronx")).toBe(11.5);
    expect(priceForStore(juice, "manhattan")).toBe(10);
  });
});
