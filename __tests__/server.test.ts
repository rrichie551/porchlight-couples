/**
 * @jest-environment node
 */
// Runs the real Worker handler and SQL against SQLite, the engine D1 uses.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { makeHandler, revenueCatEntitlement, type Env } from '../server/src/index';
import type { D1Like } from '../server/src/d1store';

function d1(): D1Like {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(__dirname, '../server/schema.sql'), 'utf8'));
  return {
    prepare(sql: string) {
      return {
        bind(...v: unknown[]) {
          const st = db.prepare(sql);
          const args = v.map((x) => (x === undefined ? null : x)) as any[];
          return {
            async first<T>() { return (st.get(...args) as T) ?? null; },
            async all<T>() { return { results: st.all(...args) as T[] }; },
            async run() { return st.run(...args); },
          };
        },
      };
    },
  };
}

function client(env: Env, fetcher: typeof fetch) {
  const handle = makeHandler({ fetcher });
  return async (method: string, p: string, body?: unknown, token?: string) => {
    const res = await handle(new Request(`https://api.test${p}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    }), env);
    return { status: res.status, json: (await res.json()) as any };
  };
}

describe('sync server', () => {
  const pushes: any[] = [];
  const rcCalls: string[] = [];
  let plusFor = '';
  const fetcher = (async (url: string, init?: RequestInit) => {
    if (String(url).startsWith('https://exp.host')) { pushes.push(JSON.parse(String(init?.body))); return new Response('{}'); }
    if (String(url).startsWith('https://api.revenuecat.com')) {
      rcCalls.push(String(url));
      const id = decodeURIComponent(String(url).split('/').pop()!);
      return new Response(JSON.stringify({ subscriber: { entitlements: id === plusFor ? { plus: { expires_date: '2099-01-01T00:00:00Z' } } : {} } }));
    }
    throw new Error('unexpected fetch ' + url);
  }) as unknown as typeof fetch;
  const env: Env = { DB: d1(), REVENUECAT_SECRET_KEY: 'sk_test', ENTITLEMENT_ID: 'plus' };
  const api = client(env, fetcher);

  it('runs the whole couple flow over HTTP', async () => {
    expect((await api('GET', '/v1/health')).json.ok).toBe(true);
    expect((await api('GET', '/v1/state')).status).toBe(401);
    expect((await api('GET', '/v1/nope')).status).toBe(404);

    const a = (await api('POST', '/v1/signup', { name: 'Ana', tz: 'Asia/Kolkata' })).json;
    const b = (await api('POST', '/v1/signup', { name: 'Sam', tz: 'Asia/Kolkata' })).json;
    expect(a.token).toBeTruthy();
    await api('POST', '/v1/me', { pushToken: 'ExponentPushToken[abcdefghijklmn]' }, a.token);
    const { code } = (await api('POST', '/v1/invite', {}, a.token)).json;
    expect(code).toMatch(/^[A-Z]{6}$/);
    expect((await api('POST', '/v1/join', { code: 'QQQQQQ' }, b.token)).json.error).toBe('invalid_code');
    const joined = await api('POST', '/v1/join', { code }, b.token);
    expect(joined.json.partner.name).toBe('Ana');
    expect(pushes.at(-1).title).toBe('Sam joined you');

    const key = joined.json.today.key;
    const t1 = (await api('POST', '/v1/answer', { key, text: 'Your patience.' }, b.token)).json;
    expect(t1.partner).toEqual({ answered: false });
    expect(pushes.at(-1).to).toBe('ExponentPushToken[abcdefghijklmn]');
    const peek = (await api('GET', `/v1/thread?key=${encodeURIComponent(key)}`, undefined, a.token)).json;
    expect(JSON.stringify(peek)).not.toContain('patience');
    const t2 = (await api('POST', '/v1/answer', { key, text: 'Your cooking.' }, a.token)).json;
    expect(t2.revealed).toBe(true);
    expect(t2.partner.text).toBe('Your patience.');
    expect((await api('POST', '/v1/heart', { key }, a.token)).json.heartedByMe).toBe(true);

    const state = (await api('GET', '/v1/state', undefined, b.token)).json;
    expect(state.streak).toBe(1);
    expect(state.today.heartedByPartner).toBe(true);
    const hist = (await api('GET', '/v1/history', undefined, a.token)).json;
    expect(hist).toEqual({ items: [], lockedCount: 0 }); // today isn't history yet

    // Plus comes from RevenueCat, never from the app.
    const paid = 'pack:date-night:dn05';
    expect((await api('POST', '/v1/answer', { key: paid, text: 'x', plus: true }, a.token)).json.error).toBe('plus_required');
    plusFor = state.me.id;
    const synced = (await api('POST', '/v1/plus/sync', {}, b.token)).json;
    expect(synced.plus).toBe(true);
    expect(rcCalls.at(-1)).toContain(encodeURIComponent(state.me.id));
    expect((await api('POST', '/v1/answer', { key: paid, text: 'Picnic.' }, a.token)).status).toBe(200);
    const packs = (await api('GET', '/v1/packs', undefined, a.token)).json;
    expect(packs).toEqual([{ packId: 'date-night', answered: ['dn05'], revealed: [] }]);
    const packList = (await api('GET', '/v1/pack?id=date-night', undefined, b.token)).json;
    expect(packList[0].partner).toEqual({ answered: true });

    expect((await api('POST', '/v1/leave', {}, a.token)).json.partner).toBeNull();
    expect((await api('DELETE', '/v1/me', undefined, a.token)).json.ok).toBe(true);
    expect((await api('GET', '/v1/state', undefined, a.token)).status).toBe(401);
  });

  it('answers bad input with clear errors', async () => {
    const r = await (makeHandler())(new Request('https://api.test/v1/signup', { method: 'POST', body: '{not json' }), env);
    expect(r.status).toBe(400);
    expect((await api('POST', '/v1/signup', { name: '' })).json.error).toBe('bad_request');
    const big = await (makeHandler())(new Request('https://api.test/v1/signup', { method: 'POST', body: 'x'.repeat(30000) }), env);
    expect(big.status).toBe(400);
  });

  it('reads RevenueCat lifetime and expired entitlements', async () => {
    const f = (body: unknown) => (async () => new Response(JSON.stringify(body))) as unknown as typeof fetch;
    expect(await revenueCatEntitlement(env, 'u', f({ subscriber: { entitlements: { plus: { expires_date: null } } } }))).toEqual({ active: true, until: null });
    expect((await revenueCatEntitlement(env, 'u', f({ subscriber: { entitlements: { plus: { expires_date: '2020-01-01T00:00:00Z' } } } }))).active).toBe(false);
    expect(await revenueCatEntitlement({ DB: env.DB }, 'u', f({}))).toEqual({ active: false, until: null });
    await expect(revenueCatEntitlement(env, 'u', (async () => new Response('', { status: 500 })) as unknown as typeof fetch)).rejects.toThrow();
  });

  it('only allows listed web origins', async () => {
    const h = makeHandler();
    const res = await h(new Request('https://api.test/v1/health', { headers: { Origin: 'https://evil.test' } }), { ...env, ALLOWED_ORIGINS: 'https://porchlight.app' });
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
    const ok = await h(new Request('https://api.test/v1/health', { headers: { Origin: 'https://porchlight.app' } }), { ...env, ALLOWED_ORIGINS: 'https://porchlight.app' });
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe('https://porchlight.app');
  });
});
