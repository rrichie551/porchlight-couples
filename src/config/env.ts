// Build-time settings. EXPO_PUBLIC_* values are baked into the app by Expo.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';
/** CI device tests and the offline preview: run the rules on the device with a stand-in partner. */
export const E2E = process.env.EXPO_PUBLIC_E2E === '1';
export const useLocalApi = (isWeb: boolean) => E2E || isWeb || (__DEV__ && !API_URL);
