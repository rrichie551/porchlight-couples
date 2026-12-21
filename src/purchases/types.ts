export type PlanKind = 'annual' | 'weekly' | 'lifetime';

export type Plan = {
  kind: PlanKind;
  price: string; // localized, from the store
  priceValue: number;
  currency: string;
  /** Free trial length in days, when the store offers one for this plan. */
  trialDays: number;
  ref?: unknown;
};

export const ENTITLEMENT = 'plus';

/** Shown before the store answers, or when the store isn't configured (development, web preview). */
export const FALLBACK_PLANS: Plan[] = [
  { kind: 'annual', price: '$39.99', priceValue: 39.99, currency: 'USD', trialDays: 7 },
  { kind: 'weekly', price: '$4.99', priceValue: 4.99, currency: 'USD', trialDays: 0 },
  { kind: 'lifetime', price: '$79.99', priceValue: 79.99, currency: 'USD', trialDays: 0 },
];

export type PurchaseResult = 'purchased' | 'cancelled' | 'unavailable' | 'error';

export function perWeek(p: Plan): string | null {
  if (p.kind !== 'annual') return null;
  const v = p.priceValue / 52;
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: p.currency, maximumFractionDigits: 2 }).format(v);
  } catch {
    return `${v.toFixed(2)} ${p.currency}`;
  }
}
