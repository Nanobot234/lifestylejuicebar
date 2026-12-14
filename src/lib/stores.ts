/** Store locations, hours, and location-based pricing/availability rules. */
export type StoreId = "bronx" | "manhattan";

export interface StoreInfo {
  id: StoreId;
  label: string;
  address: string;
  hours: string;
}

export const STORES: StoreInfo[] = [
  { id: "bronx", label: "Bronx", address: "6 E. 167th St., Bronx, NY", hours: "Mon–Sat 8 a.m.–8 p.m." },
  { id: "manhattan", label: "Manhattan", address: "411 W. 35th St., New York, NY", hours: "Mon–Sat 8 a.m.–7 p.m." },
];

export const CLOSED_NOTE = "Closed Sundays";

/** Smoothies and juices can be priced differently per store. */
const LOCATION_PRICED = ["superfood blends", "protein blends", "fresh juice", "cold-pressed juice"];

export function isLocationPriced(category: string): boolean {
  return LOCATION_PRICED.includes(category);
}

export interface LocationProductFields {
  category: string;
  price: number;
  priceBronx?: number | null;
  priceManhattan?: number | null;
  soldOutBronx?: boolean;
  soldOutManhattan?: boolean;
}

/** Price at a store; null means "choose a store first" for smoothies/juices. */
export function priceForStore(p: LocationProductFields, store: StoreId | null): number | null {
  if (!isLocationPriced(p.category)) return p.price;
  if (!store) return null;
  const override = store === "bronx" ? p.priceBronx : p.priceManhattan;
  return override ?? p.price;
}

/** Sold out at the chosen store, or at both stores when none is chosen. */
export function isSoldOut(p: LocationProductFields, store: StoreId | null): boolean {
  if (store === "bronx") return !!p.soldOutBronx;
  if (store === "manhattan") return !!p.soldOutManhattan;
  return !!p.soldOutBronx && !!p.soldOutManhattan;
}

/** Sold out at exactly one store, so the customer must pick a store before ordering. */
export function availabilityNeedsStore(p: LocationProductFields): boolean {
  return !!p.soldOutBronx !== !!p.soldOutManhattan;
}

const PRODUCT_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** Cart IDs may carry a size/store/topping suffix; this is the menu item behind them. */
export function productIdOf(cartItemId: string): string {
  return String(cartItemId).match(PRODUCT_ID_RE)?.[0] ?? String(cartItemId);
}

/**
 * Names of cart lines that the store filling the order has marked sold out,
 * judged against the menu as it is now (not as it was when they were added).
 */
export function soldOutCartItems(
  cart: { id: string; name: string }[],
  menu: (LocationProductFields & { id: string })[],
  store: StoreId | null,
): string[] {
  const byId = new Map(menu.map((p) => [p.id, p]));
  return cart
    .filter((item) => {
      const product = byId.get(productIdOf(item.id));
      return product ? isSoldOut(product, store) : false;
    })
    .map((item) => item.name);
}
