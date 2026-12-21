import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

// The sign-in key lives in the Keychain / Keystore. If that's unavailable (it can be on unsigned
// simulator builds or a locked-down device), fall back to the app's private storage rather than
// leaving someone unable to sign in.
const KEY = 'porchlight.token';
const FALLBACK = 'porchlight.token.fallback';
const withTimeout = <T,>(p: Promise<T>, ms: number, fallback: T) => Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);

export const session = {
  async get(): Promise<string | null> {
    const secure = await withTimeout(SecureStore.getItemAsync(KEY).catch(() => null), 4000, null);
    if (secure) return secure;
    return AsyncStorage.getItem(FALLBACK).catch(() => null);
  },
  async set(token: string) {
    try {
      await SecureStore.setItemAsync(KEY, token);
      await AsyncStorage.removeItem(FALLBACK).catch(() => {});
    } catch {
      await AsyncStorage.setItem(FALLBACK, token);
    }
  },
  async clear() {
    await SecureStore.deleteItemAsync(KEY).catch(() => {});
    await AsyncStorage.removeItem(FALLBACK).catch(() => {});
  },
};
