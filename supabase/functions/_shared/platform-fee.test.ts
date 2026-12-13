import { expect, test } from "bun:test";
import { DEFAULT_PLATFORM_FEE_CENTS, platformFeeCents } from "./platform-fee";

test("platform fee defaults to exactly 65 cents per enabled order", () => {
  expect(DEFAULT_PLATFORM_FEE_CENTS).toBe(65);
  expect(platformFeeCents(true)).toBe(65);
  expect(platformFeeCents(true, 65)).toBe(65);
});

test("no Connect fee is collected until charges are enabled", () => {
  expect(platformFeeCents(false, 65)).toBe(0);
});