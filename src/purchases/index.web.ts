// Web preview only: no real purchases.
import { FALLBACK_PLANS, type Plan, type PurchaseResult } from './types';
export * from './types';
let plus = false;
const listeners = new Set<(p: boolean) => void>();
export const storeConfigured = () => false;
export const simulatedPlus = () => plus;
export async function initPurchases(_u?: string | null) { return false; }
export function onPlusChange(cb: (p: boolean) => void) { listeners.add(cb); return () => { listeners.delete(cb); }; }
export async function getPlans(): Promise<Plan[]> { return FALLBACK_PLANS; }
export async function purchase(_p: Plan): Promise<PurchaseResult> { plus = true; listeners.forEach((l) => l(true)); return 'purchased'; }
export async function restore() { return plus; }
export function setSimulatedPlus(v: boolean) { plus = v; }
