import { expect, test } from "bun:test";
import { soldOutNames } from "./availability";

const menu = [
  { id: "a", name: "Avocado Toast", sold_out_bronx: false, sold_out_manhattan: true },
  { id: "b", name: "Acai Bowl", sold_out_bronx: false, sold_out_manhattan: false },
];

test("payment is refused for items sold out at the store filling the order", () => {
  expect(soldOutNames(["a", "b"], menu, "manhattan")).toEqual(["Avocado Toast"]);
  expect(soldOutNames(["a", "b"], menu, "bronx")).toEqual([]);
});

test("with no store known, only items sold out at both stores are refused", () => {
  expect(soldOutNames(["a"], menu, null)).toEqual([]);
  expect(soldOutNames(["a"], [{ ...menu[0], sold_out_bronx: true }], null)).toEqual(["Avocado Toast"]);
});
