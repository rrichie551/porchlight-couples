const KEY = 'porchlight.token';
const ls = () => (typeof localStorage === 'undefined' ? null : localStorage);
export const session = {
  get: async () => ls()?.getItem(KEY) ?? null,
  set: async (t: string) => { ls()?.setItem(KEY, t); },
  clear: async () => { ls()?.removeItem(KEY); },
};
