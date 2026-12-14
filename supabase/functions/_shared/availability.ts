// Per-store sold-out rule for checkout, mirroring isSoldOut in src/lib/stores.ts.
export type StoreId = "bronx" | "manhattan";

export interface MenuAvailability {
  id: string;
  name: string;
  sold_out_bronx: boolean | null;
  sold_out_manhattan: boolean | null;
}

/** Names of the requested items that are sold out at the store (both stores when none is known). */
export function soldOutNames(productIds: string[], menu: MenuAvailability[], store: StoreId | null): string[] {
  return menu
    .filter((p) => productIds.includes(p.id))
    .filter((p) =>
      store === "bronx"
        ? !!p.sold_out_bronx
        : store === "manhattan"
        ? !!p.sold_out_manhattan
        : !!p.sold_out_bronx && !!p.sold_out_manhattan
    )
    .map((p) => p.name);
}
