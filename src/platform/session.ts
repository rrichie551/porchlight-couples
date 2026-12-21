import * as SecureStore from 'expo-secure-store';
const KEY = 'porchlight.token';
const withTimeout = <T,>(p: Promise<T>, ms: number, fallback: T) => Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);
export const session = {
  get: () => withTimeout(SecureStore.getItemAsync(KEY).catch(() => null), 4000, null),
  set: (t: string) => SecureStore.setItemAsync(KEY, t),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
