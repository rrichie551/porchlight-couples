// Web preview only: ?demo=<screen>&plus=1 seeds a sample couple so every screen can be checked and screenshotted.
import { LocalApi } from './api/local';
import { dayKey } from '../shared/days';
import { PACKS } from '../shared/library';
import { packThreadKey } from '../shared/core';
import type { Demo, Route } from './state/AppContext';

const ANA = [
  'When you leave the hall light on for me. Every single time.',
  'Our walk by the river last spring, when it started raining and we didn’t care.',
  'Somewhere with a kitchen big enough for both of us to cook at once.',
  'Honestly, how calm you stay when I’m spiralling.',
  'A slow Sunday: market, a long lunch, a nap I won’t apologise for.',
  'That you still text me good morning when we’re in the same house.',
  'I want us to learn to dance. Badly, but together.',
  'You were so nervous you ordered two coffees and drank both.',
  'Your laugh when you’re trying not to laugh.',
  'A tiny cabin, no signal, a pile of books.',
  'Less phone in bed. More talking like this.',
  'That we’re a team, even on the bad days.',
];
const SAM = [
  'When you hum while you cook. The whole flat feels like home.',
  'The rain walk. I still have the soggy ticket from that day.',
  'Near the sea. You can have the big kitchen, I want a porch.',
  'You remember the small things I mention once and forget.',
  'Coffee on the step, nowhere to be, you reading me the headlines.',
  'How you say my name when you’re about to tell me something good.',
  'Dancing sounds terrifying. I’m in.',
  'Two coffees was a power move and I stand by it.',
  'How you get so excited about other people’s good news.',
  'Anywhere, as long as there’s a fire and you hog the blanket.',
  'More weekends where we don’t plan anything at all.',
  'That you make ordinary days feel like something.',
];

export async function loadDemo(): Promise<Demo | null> {
  const q = new URLSearchParams(globalThis.location?.search ?? '');
  const mode = q.get('demo');
  if (!mode) return null;
  const plus = q.get('plus') === '1';
  if (q.get('os')) (globalThis as { __storeOS?: string }).__storeOS = q.get('os')!;
  const days = Number(q.get('days') ?? (mode.startsWith('together') ? 12 : 6));
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const realNow = Date.now();
  const clock = { t: realNow - days * 86_400_000 };
  let plusOn = false;
  const api = new LocalApi({ now: () => clock.t, plus: () => plusOn, partner: null });

  if (mode === 'welcome' || mode === 'name' || mode === 'join-new') {
    clock.t = realNow;
    return { api, token: null, route: mode === 'name' ? { name: 'name' } : mode === 'join-new' ? { name: 'join' } : { name: 'welcome' } };
  }

  const a = await api.core.signup({ name: 'Ana', tz });
  const A = () => api.core.auth(a.token);
  const solo = mode === 'invite' || mode === 'today-solo' || mode === 'join';
  let bTok = '';
  if (!solo) {
    const b = await api.core.signup({ name: 'Sam', tz });
    bTok = b.token;
    await api.core.join(await api.core.auth(b.token), await api.core.createInvite(await A()));
    const B = () => api.core.auth(bTok);
    for (let d = 0; d < days; d++) {
      const s = await api.core.state(await A());
      const skip = d === 2 && days > 8; // one missed day keeps the history honest
      if (!skip) {
        await api.core.answer(await A(), s.today.key, ANA[d % ANA.length]);
        await api.core.answer(await B(), s.today.key, SAM[d % SAM.length]);
        if (d % 3 === 0) await api.core.heart(await B(), s.today.key);
      }
      clock.t += 86_400_000;
    }
    // A pack conversation, so Explore shows progress.
    const dn = PACKS.find((p) => p.id === 'date-night')!;
    const free = packThreadKey(dn.id, dn.questions[0].id);
    await api.core.answer(await A(), free, 'A long dinner somewhere we’ve never been, phones in the car.');
    await api.core.answer(await B(), free, 'Cooking together, badly, with music too loud.');
  }
  clock.t = realNow;
  if (plus) { plusOn = true; await api.core.syncPlus(await A()); }

  const today = (await api.core.state(await A())).today.key;
  const B = () => api.core.auth(bTok);
  const tq = 'I think it’s the little rituals. Your coffee on my side of the desk.';
  if (mode === 'today-waiting' || mode === 'today-revealed') await api.core.answer(await A(), today, tq);
  if (mode === 'today-partner' || mode === 'today-revealed') await api.core.answer(await B(), today, 'You make the house feel lived in. In the best way.');
  if (mode === 'today-revealed') await api.core.heart(await B(), today);
  if (mode === 'today-solo') await api.core.answer(await A(), today, tq);
  if (mode === 'invite' || mode === 'today-solo') await api.core.createInvite(await A());

  const routes: Record<string, Route> = {
    invite: { name: 'invite' },
    join: { name: 'join' },
    'today-new': { name: 'home', tab: 'today' },
    'today-waiting': { name: 'home', tab: 'today' },
    'today-partner': { name: 'home', tab: 'today' },
    'today-revealed': { name: 'home', tab: 'today' },
    'today-solo': { name: 'home', tab: 'today' },
    together: { name: 'home', tab: 'together' },
    explore: { name: 'home', tab: 'explore' },
    pack: { name: 'pack', id: q.get('pack') ?? 'date-night' },
    thread: { name: 'thread', key: packThreadKey('date-night', PACKS.find((p) => p.id === 'date-night')!.questions[0].id) },
    day: { name: 'thread', key: `day:${dayKey(realNow - 86_400_000, tz)}` },
    paywall: { name: 'paywall', source: 'demo' },
    settings: { name: 'settings' },
  };
  const route = routes[mode] ?? { name: 'home', tab: 'today' };
  const prefs = { askedNotifications: q.get('ask') !== '1', reminder: { on: true, hour: 20 } };
  return { api, token: a.token, route, prefs, plus };
}
