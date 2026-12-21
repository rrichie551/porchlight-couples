// Porchlight sync server: a Cloudflare Worker with a D1 database.
import { Porchlight, type Entitlement, type Notice } from '../../shared/core';
import { ApiError } from '../../shared/types';
import { D1Store, type D1Like } from './d1store';

export type Env = {
  DB: D1Like;
  /** RevenueCat secret API key (v1). Without it nobody gets Plus. */
  REVENUECAT_SECRET_KEY?: string;
  ENTITLEMENT_ID?: string;
  /** Comma-separated origins allowed for the web preview. */
  ALLOWED_ORIGINS?: string;
};

export async function revenueCatEntitlement(env: Env, userId: string, fetcher: typeof fetch = fetch): Promise<Entitlement> {
  if (!env.REVENUECAT_SECRET_KEY) return { active: false, until: null };
  const res = await fetcher(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${env.REVENUECAT_SECRET_KEY}`, 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(`revenuecat ${res.status}`);
  const body = (await res.json()) as { subscriber?: { entitlements?: Record<string, { expires_date: string | null }> } };
  const ent = body.subscriber?.entitlements?.[env.ENTITLEMENT_ID ?? 'plus'];
  if (!ent) return { active: false, until: null };
  if (ent.expires_date === null) return { active: true, until: null }; // lifetime
  const until = Date.parse(ent.expires_date);
  return { active: until > Date.now(), until };
}

export async function expoPush(token: string, n: Notice, fetcher: typeof fetch = fetch) {
  await fetcher('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ to: token, title: n.title, body: n.body, data: n.data ?? {}, sound: 'default' }),
  });
}

type Handler = (core: Porchlight, req: Request, body: any, url: URL) => Promise<unknown>;

const authed = (fn: (core: Porchlight, user: Awaited<ReturnType<Porchlight['auth']>>, body: any, url: URL) => Promise<unknown>): Handler =>
  async (core, req, body, url) => {
    const h = req.headers.get('Authorization') ?? '';
    const user = await core.auth(h.startsWith('Bearer ') ? h.slice(7) : '');
    return fn(core, user, body, url);
  };

const routes: Record<string, Handler> = {
  'POST /v1/signup': async (core, _r, b) => core.signup({ name: b.name, tz: b.tz }),
  'GET /v1/state': authed((c, u) => c.state(u)),
  'POST /v1/me': authed((c, u, b) => c.update(u, { name: b.name, tz: b.tz, pushToken: b.pushToken, firstRevealSeen: b.firstRevealSeen })),
  'DELETE /v1/me': authed(async (c, u) => { await c.deleteAccount(u); return { ok: true }; }),
  'POST /v1/invite': authed(async (c, u) => ({ code: await c.createInvite(u) })),
  'POST /v1/join': authed((c, u, b) => c.join(u, b.code)),
  'POST /v1/leave': authed((c, u) => c.leave(u)),
  'GET /v1/thread': authed((c, u, _b, url) => c.thread(u, url.searchParams.get('key'))),
  'POST /v1/answer': authed((c, u, b) => c.answer(u, b.key, b.text)),
  'POST /v1/heart': authed((c, u, b) => c.heart(u, b.key, b.on)),
  'POST /v1/nudge': authed((c, u, b) => c.nudge(u, b.key)),
  'GET /v1/history': authed((c, u, _b, url) => c.history(u, url.searchParams.get('before') ?? undefined)),
  'GET /v1/packs': authed((c, u) => c.packProgress(u)),
  'GET /v1/pack': authed((c, u, _b, url) => c.packThreads(u, url.searchParams.get('id') ?? '')),
  'POST /v1/plus/sync': authed((c, u) => c.syncPlus(u)),
  'GET /v1/health': async () => ({ ok: true }),
};

function cors(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return {};
  return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, DELETE', Vary: 'Origin' };
}

export function makeHandler(deps: { fetcher?: typeof fetch; now?: () => number } = {}) {
  return async function handle(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors(req, env) };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
    const route = routes[`${req.method} ${url.pathname}`];
    if (!route) return new Response(JSON.stringify({ error: 'not_found', message: 'Not found' }), { status: 404, headers: head });
    const core = new Porchlight({
      store: new D1Store(env.DB),
      now: deps.now,
      entitlement: (id) => revenueCatEntitlement(env, id, deps.fetcher),
      notify: (token, n) => expoPush(token, n, deps.fetcher),
    });
    try {
      let body: any = {};
      if (req.method === 'POST') {
        const text = await req.text();
        if (text.length > 20_000) throw new ApiError('bad_request', 'Too large.');
        body = text ? JSON.parse(text) : {};
        if (typeof body !== 'object' || body === null) body = {};
      }
      const out = await route(core, req, body, url);
      return new Response(JSON.stringify(out), { status: 200, headers: head });
    } catch (e) {
      if (e instanceof ApiError) return new Response(JSON.stringify({ error: e.code, message: e.message }), { status: e.status, headers: head });
      if (e instanceof SyntaxError) return new Response(JSON.stringify({ error: 'bad_request', message: 'Bad JSON.' }), { status: 400, headers: head });
      console.error(e);
      return new Response(JSON.stringify({ error: 'server', message: 'Something went wrong. Try again.' }), { status: 500, headers: head });
    }
  };
}

const handle = makeHandler();
export default { fetch: (req: Request, env: Env) => handle(req, env) };
