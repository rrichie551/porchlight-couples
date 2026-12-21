import { Porchlight } from '../shared/core';
import { MemoryStore, LIFETIME } from '../shared/store';

export function setup(start = Date.parse('2026-12-20T09:00:00Z')) {
  const store = new MemoryStore();
  const clock = { t: start };
  const sent: { token: string; title: string; body: string }[] = [];
  const plus = new Set<string>();
  const core = new Porchlight({
    store,
    now: () => clock.t,
    entitlement: async (id) => ({ active: plus.has(id), until: plus.has(id) ? LIFETIME : null }),
    notify: async (token, n) => { sent.push({ token, ...n }); },
  });
  const advance = (hours: number) => { clock.t += hours * 3_600_000; };
  return { store, core, clock, sent, plus, advance };
}

export async function linkedCouple(env = setup(), tz = 'Asia/Kolkata') {
  const a = await env.core.signup({ name: 'Ana', tz });
  const b = await env.core.signup({ name: 'Sam', tz });
  const ua = await env.core.auth(a.token);
  const code = await env.core.createInvite(ua);
  await env.core.join(await env.core.auth(b.token), code);
  const u = async (t: string) => env.core.auth(t);
  return { ...env, a, b, A: () => u(a.token), B: () => u(b.token), code };
}
