import AsyncStorage from '@react-native-async-storage/async-storage';

export type Prefs = {
  reminder: { on: boolean; hour: number };
  askedNotifications: boolean;
  seenPaywallAfterReveal: boolean;
  reviewAsked: boolean;
};
export const DEFAULT_PREFS: Prefs = { reminder: { on: false, hour: 20 }, askedNotifications: false, seenPaywallAfterReveal: false, reviewAsked: false };
const KEY = 'porchlight.prefs';

export async function loadPrefs(): Promise<Prefs> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}
export async function savePrefs(p: Prefs) {
  try { await AsyncStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ }
}
export const localStoreKey = 'porchlight.localstore';
export async function loadLocalStore(): Promise<string | null> {
  try { return await AsyncStorage.getItem(localStoreKey); } catch { return null; }
}
export async function saveLocalStore(json: string) {
  try { await AsyncStorage.setItem(localStoreKey, json); } catch { /* ignore */ }
}
