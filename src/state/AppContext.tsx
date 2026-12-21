import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, Platform } from 'react-native';
import * as StoreReview from 'expo-store-review';
import { MemoryStore } from '../../shared/store';
import { ApiError, type CoupleState, type ThreadView } from '../../shared/types';
import type { Api } from '../api/Api';
import { HttpApi } from '../api/http';
import { LocalApi } from '../api/local';
import { API_URL, E2E, useLocalApi } from '../config/env';
import { DEFAULT_PREFS, loadLocalStore, loadPrefs, saveLocalStore, savePrefs, type Prefs } from '../platform/prefs';
import { session } from '../platform/session';
import { askForNotifications, onNotificationOpen, pushToken, setDailyReminder } from '../platform/notify';
import { FALLBACK_PLANS, getPlans, initPurchases, onPlusChange, purchase as buy, restore as restoreStore, simulatedPlus, type Plan, type PurchaseResult } from '../purchases';

export type Tab = 'today' | 'together' | 'explore';
export type Route =
  | { name: 'welcome' }
  | { name: 'name'; then?: 'join' }
  | { name: 'invite' }
  | { name: 'join' }
  | { name: 'home'; tab: Tab }
  | { name: 'thread'; key: string }
  | { name: 'pack'; id: string }
  | { name: 'paywall'; source: string }
  | { name: 'settings' };

export type Demo = { api: LocalApi; token: string | null; route: Route; prefs?: Partial<Prefs>; plus?: boolean };

type Ctx = {
  ready: boolean;
  route: Route;
  state: CoupleState | null;
  prefs: Prefs;
  plans: Plan[];
  plus: boolean;
  api: Api;
  version: number; // bumps whenever couple data may have changed
  navigate: (r: Route) => void;
  replace: (r: Route) => void;
  back: () => void;
  setTab: (t: Tab) => void;
  refresh: () => Promise<void>;
  signup: (name: string) => Promise<void>;
  join: (code: string) => Promise<void>;
  answer: (key: string, text: string) => Promise<ThreadView>;
  setPrefs: (p: Partial<Prefs>) => void;
  enableNotifications: () => Promise<boolean>;
  purchase: (p: Plan) => Promise<PurchaseResult>;
  restore: () => Promise<boolean>;
  rename: (name: string) => Promise<void>;
  leave: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  openPaywall: (source: string) => void;
  markFirstRevealSeen: () => void;
};

const AppCtx = createContext<Ctx | null>(null);
export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp outside provider');
  return c;
}

const tz = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
};

function makeApi(demo?: Demo | null): Api {
  if (demo) return demo.api;
  if (useLocalApi(Platform.OS === 'web')) {
    return new LocalApi({ partner: { name: 'Sam', joinAfterMs: E2E ? 1500 : 4000, answerAfterMs: E2E ? 1500 : 5000 }, persist: (s, partnerToken) => saveLocalStore(JSON.stringify({ ...s.toJSON(), partnerToken })), plus: simulatedPlus });
  }
  return new HttpApi(API_URL);
}

export function AppProvider({ children, demo }: { children: React.ReactNode; demo?: Demo | null }) {
  const api = useMemo(() => makeApi(demo), [demo]);
  const [ready, setReady] = useState(false);
  const [stack, setStack] = useState<Route[]>([demo?.route ?? { name: 'welcome' }]);
  const [state, setState] = useState<CoupleState | null>(null);
  const [prefs, setPrefsState] = useState<Prefs>({ ...DEFAULT_PREFS, ...demo?.prefs });
  const [plans, setPlans] = useState<Plan[]>(FALLBACK_PLANS);
  const [version, setVersion] = useState(0);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const route = stack[stack.length - 1];

  const navigate = useCallback((r: Route) => setStack((s) => [...s, r]), []);
  const replace = useCallback((r: Route) => setStack([r]), []);
  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  const setTab = useCallback((tab: Tab) => setStack((s) => [...s.slice(0, -1), { name: 'home', tab }]), []);

  const setPrefs = useCallback((p: Partial<Prefs>) => {
    setPrefsState((cur) => {
      const next = { ...cur, ...p };
      if (!demo) savePrefs(next);
      return next;
    });
  }, [demo]);

  const signOut = useCallback(async () => {
    await session.clear();
    api.setToken(null);
    setState(null);
    setStack([{ name: 'welcome' }]);
  }, [api]);

  const refresh = useCallback(async () => {
    try {
      const s = await api.state();
      setState(s);
      setVersion((v) => v + 1);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'unauthorized') await signOut();
    }
  }, [api, signOut]);

  // Boot
  useEffect(() => {
    let live = true;
    (async () => {
      try {
      if (!demo) {
        const p = await loadPrefs();
        if (live) setPrefsState(p);
        if (api instanceof LocalApi) {
          const raw = await loadLocalStore();
          if (raw) {
            try {
              const json = JSON.parse(raw);
              Object.assign(api.store, MemoryStore.fromJSON(json));
              api.setPartnerToken(json.partnerToken ?? null);
            } catch { /* start fresh */ }
          }
        }
      }
      const token = demo ? demo.token : await session.get();
      if (token) {
        api.setToken(token);
        try {
          const s = await api.state();
          if (!live) return;
          setState(s);
          initPurchases(s.me.id).then(() => getPlans().then(setPlans));
          if (!demo) setStack([{ name: 'home', tab: 'today' }]);
        } catch (e) {
          if (e instanceof ApiError && e.code === 'unauthorized') { await session.clear(); api.setToken(null); }
          else if (!demo) setStack([{ name: 'home', tab: 'today' }]);
        }
      } else {
        initPurchases(null).then(() => getPlans().then(setPlans));
      }
      } catch (e) {
        console.warn('Porchlight boot failed', e);
      } finally {
        if (live) setReady(true);
      }
    })();
    return () => { live = false; };
  }, [api, demo]);

  // Stay in sync: on focus, when the local stand-in partner acts, and gently while waiting.
  useEffect(() => {
    if (api instanceof LocalApi) api.onChange = () => { refresh(); };
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active' && state) refresh(); });
    return () => sub.remove();
  }, [api, refresh, state]);

  const waiting = !!state && (!state.partner || (state.today.mine !== null && !state.today.revealed));
  useEffect(() => {
    if (!waiting || demo) return;
    const t = setInterval(() => { if (AppState.currentState === 'active') refresh(); }, 15_000);
    return () => clearInterval(t);
  }, [waiting, refresh, demo]);

  useEffect(() => onPlusChange(() => { api.syncPlus().then((s) => { setState(s); setVersion((v) => v + 1); }).catch(() => {}); }), [api]);

  useEffect(() => onNotificationOpen((data) => {
    const key = typeof data.key === 'string' ? data.key : null;
    refresh();
    if (key && key.startsWith('pack:')) navigate({ name: 'thread', key });
    else setStack([{ name: 'home', tab: 'today' }]);
  }), [navigate, refresh]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) { back(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, back]);

  // Keep the daily reminder in step with the partner's name and the chosen hour.
  useEffect(() => {
    if (demo || !state) return;
    setDailyReminder(prefs.reminder.on ? prefs.reminder.hour : null, state.partner?.name).catch(() => {});
  }, [prefs.reminder.on, prefs.reminder.hour, state?.partner?.name, demo, state]);

  const registerPush = useCallback(async () => {
    const t = await pushToken();
    if (t) await api.update({ pushToken: t }).catch(() => {});
  }, [api]);

  const signup = useCallback(async (name: string) => {
    const out = await api.signup(name, tz());
    if (!demo) await session.set(out.token);
    api.setToken(out.token);
    setState(out.state);
    initPurchases(out.userId).then(() => getPlans().then(setPlans));
  }, [api, demo]);

  const join = useCallback(async (code: string) => {
    const s = await api.join(code);
    setState(s);
    setVersion((v) => v + 1);
  }, [api]);

  const answer = useCallback(async (key: string, text: string) => {
    const t = await api.answer(key, text);
    await refresh();
    if (t.revealed && !prefsRef.current.reviewAsked && state && state.daysTogether >= 4 && Platform.OS !== 'web' && !E2E) {
      setPrefs({ reviewAsked: true });
      StoreReview.isAvailableAsync().then((ok) => { if (ok) StoreReview.requestReview(); }).catch(() => {});
    }
    return t;
  }, [api, refresh, state, setPrefs]);

  const enableNotifications = useCallback(async () => {
    setPrefs({ askedNotifications: true });
    const ok = await askForNotifications().catch(() => false);
    if (ok) { setPrefs({ reminder: { ...prefsRef.current.reminder, on: true } }); await registerPush(); }
    return ok;
  }, [setPrefs, registerPush]);

  useEffect(() => { if (state && prefs.askedNotifications && !demo) registerPush(); }, [state?.me.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const purchase = useCallback(async (p: Plan) => {
    const r = await buy(p);
    if (r === 'purchased') {
      try { setState(await api.syncPlus()); } catch { /* listener will retry */ }
      setVersion((v) => v + 1);
    }
    return r;
  }, [api]);

  const restore = useCallback(async () => {
    const ok = await restoreStore();
    try { const s = await api.syncPlus(); setState(s); setVersion((v) => v + 1); return ok || s.plus; } catch { return ok; }
  }, [api]);

  const rename = useCallback(async (name: string) => { setState(await api.update({ name })); }, [api]);
  const leave = useCallback(async () => { setState(await api.leave()); setVersion((v) => v + 1); setStack([{ name: 'home', tab: 'today' }]); }, [api]);
  const deleteAccount = useCallback(async () => { await api.deleteMe(); await setDailyReminder(null).catch(() => {}); await signOut(); }, [api, signOut]);
  const openPaywall = useCallback((source: string) => navigate({ name: 'paywall', source }), [navigate]);
  const markFirstRevealSeen = useCallback(() => {
    setState((s) => (s ? { ...s, firstRevealSeen: true } : s));
    api.update({ firstRevealSeen: true }).catch(() => {});
  }, [api]);

  const plus = !!state?.plus || (!!demo?.plus);

  const value: Ctx = {
    ready, route, state, prefs, plans, plus, api, version,
    navigate, replace, back, setTab, refresh, signup, join, answer, setPrefs, enableNotifications,
    purchase, restore, rename, leave, deleteAccount, openPaywall, markFirstRevealSeen,
  };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
