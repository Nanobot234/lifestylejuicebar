// Amounts are in cents so Stripe receives an exact integer.
export const DEFAULT_PLATFORM_FEE_CENTS = 65;

export function platformFeeCents(chargesEnabled: boolean, configured?: number | null): number {
  return chargesEnabled ? Math.max(0, Number(configured ?? DEFAULT_PLATFORM_FEE_CENTS)) : 0;
}