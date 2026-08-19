/**
 * All monetary values are stored and computed as INTEGER minor units (cents).
 * This removes the floating-point rounding class of bugs the Base44 code had.
 * Format to a decimal string only at the presentation edge (client).
 */

/** Tax on a taxable amount, rounded to the nearest cent. */
export function taxOf(taxableCents: number, ratePercent: number): number {
  return Math.round((taxableCents * ratePercent) / 100);
}

/** Clamp a discount so it never exceeds the amount it applies to, nor goes negative. */
export function clampDiscount(discountCents: number, ofCents: number): number {
  if (discountCents <= 0) return 0;
  return Math.min(Math.round(discountCents), ofCents);
}

/** Guard that a value is a non-negative integer number of cents. */
export function assertCents(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative integer (cents), got ${String(value)}`);
  }
  return value;
}
