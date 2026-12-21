import { Platform } from 'react-native';
import Purchases, { LOG_LEVEL, PACKAGE_TYPE, type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
import { E2E } from '../config/env';
import { ENTITLEMENT, FALLBACK_PLANS, type Plan, type PlanKind, type PurchaseResult } from './types';

export * from './types';

// Public SDK keys from RevenueCat (Project settings > API keys). Safe to ship in the app.
const KEY = Platform.select({ ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY, android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY });

let configured = false;
let simulated = false; // development and CI builds only
const listeners = new Set<(plus: boolean) => void>();
const has = (info: CustomerInfo) => Boolean(info.entitlements.active[ENTITLEMENT]);
const canSimulate = () => __DEV__ || E2E;

export const storeConfigured = () => configured;
export const simulatedPlus = () => simulated;

export async function initPurchases(userId?: string | null): Promise<boolean> {
  if (!KEY) return false;
  try {
    if (!configured) {
      if (__DEV__) Purchases.setLogLevel(LOG_LEVEL.WARN);
      Purchases.configure({ apiKey: KEY, appUserID: userId ?? undefined });
      configured = true;
      Purchases.addCustomerInfoUpdateListener((info) => listeners.forEach((l) => l(has(info))));
    } else if (userId) {
      await Purchases.logIn(userId);
    }
  } catch {
    /* stays unconfigured */
  }
  return configured;
}

export function onPlusChange(cb: (plus: boolean) => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

function kindOf(p: PurchasesPackage): PlanKind | null {
  switch (p.packageType) {
    case PACKAGE_TYPE.ANNUAL: return 'annual';
    case PACKAGE_TYPE.WEEKLY: return 'weekly';
    case PACKAGE_TYPE.LIFETIME: return 'lifetime';
    default: return null;
  }
}

function trialDays(p: PurchasesPackage): number {
  const i = p.product.introPrice;
  if (!i || i.price !== 0) return 0;
  const n = i.periodNumberOfUnits * (i.cycles || 1);
  return i.periodUnit === 'DAY' ? n : i.periodUnit === 'WEEK' ? n * 7 : i.periodUnit === 'MONTH' ? n * 30 : 0;
}

export async function getPlans(): Promise<Plan[]> {
  if (!configured) return FALLBACK_PLANS;
  try {
    const off = await Purchases.getOfferings();
    const plans = (off.current?.availablePackages ?? [])
      .map((p) => {
        const kind = kindOf(p);
        return kind ? { kind, price: p.product.priceString, priceValue: p.product.price, currency: p.product.currencyCode, trialDays: trialDays(p), ref: p } : null;
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);
    const order: PlanKind[] = ['annual', 'weekly', 'lifetime'];
    return plans.length ? plans.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)) : FALLBACK_PLANS;
  } catch {
    return FALLBACK_PLANS;
  }
}

export async function purchase(plan: Plan): Promise<PurchaseResult> {
  if (!configured || !plan.ref) {
    if (canSimulate()) { simulated = true; listeners.forEach((l) => l(true)); return 'purchased'; }
    return 'unavailable';
  }
  try {
    const { customerInfo } = await Purchases.purchasePackage(plan.ref as PurchasesPackage);
    const ok = has(customerInfo);
    listeners.forEach((l) => l(ok));
    return ok ? 'purchased' : 'error';
  } catch (e) {
    return (e as { userCancelled?: boolean }).userCancelled ? 'cancelled' : 'error';
  }
}

export async function restore(): Promise<boolean> {
  if (!configured) return simulated;
  try {
    const ok = has(await Purchases.restorePurchases());
    listeners.forEach((l) => l(ok));
    return ok;
  } catch {
    return false;
  }
}
