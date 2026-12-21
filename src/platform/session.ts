import * as SecureStore from 'expo-secure-store';
const KEY = 'porchlight.token';
export const session = {
  get: () => SecureStore.getItemAsync(KEY),
  set: (t: string) => SecureStore.setItemAsync(KEY, t),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
