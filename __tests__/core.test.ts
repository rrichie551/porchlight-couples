import { addDays, dayKey, msUntilNextDay } from '../shared/days';
import { DAILY, PACKS, dailyFor } from '../shared/library';
import { ApiError } from '../shared/types';
import { linkedCouple, setup } from './helpers';

const code = async (p: Promise<unknown>) => {
  try { await p; } catch (e) { return (e as ApiError).code; }
  return 'ok';
};

describe('days', () => {
  it('uses the local calendar day', () => {
    const t = Date.parse('2026-12-20T20:00:00Z');
    expect(dayKey(t, 'Asia/Kolkata')).toBe('2026-12-21');
    expect(dayKey(t, 'America/New_York')).toBe('2026-12-20');
    expect(dayKey(t, 'Not/AZone')).toBe('2026-12-20');
  });
  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
  it('counts down to local midnight', () => {
    const t = Date.parse('2026-12-20T17:30:00Z'); // 23:00 in Kolkata
    const ms = msUntilNextDay(t, 'Asia/Kolkata');
    expect(Math.abs(ms - 3_600_000)).toBeLessThan(60_000);
  });
});

describe('library', () => {
  it('has the full question set with unique ids', () => {
    expect(DAILY).toHaveLength(400);
    expect(PACKS).toHaveLength(10);
    const ids = [...DAILY.map((q) => q.id), ...PACKS.flatMap((p) => p.questions.map((q) => q.id))];
    expect(new Set(ids).size).toBe(ids.length);
    expect(dailyFor(0).id).toBe('d001');
    expect(dailyFor(400).id).toBe('d001');
    expect(DAILY[0].text).not.toContain("'");
  });
});

describe('signing up and linking', () => {
  it('lets you answer before your partner joins, and keeps it after they join', async () => {
    const env = setup();
    const a = await env.core.signup({ name: '  Ana  ', tz: 'Asia/Kolkata' });
    expect(a.state.me.name).toBe('Ana');
    expect(a.state.partner).toBeNull();
    expect(a.state.today.questionId).toBe('d001');
    const ua = await env.core.auth(a.token);
    const t = await env.core.answer(ua, a.state.today.key, 'When you bring me tea.');
    expect(t.mine?.text).toBe('When you bring me tea.');
    expect(t.revealed).toBe(false);
    expect(t.partner).toBeNull();

    const b = await env.core.signup({ name: 'Sam', tz: 'Europe/London' });
    const ub = await env.core.auth(b.token);
    await env.core.answer(ub, b.state.today.key, 'Your laugh.');
    const invite = await env.core.createInvite(ua);
    expect(invite).toMatch(/^[A-Z]{6}$/);
    expect(await env.core.createInvite(ua)).toBe(invite); // same code until used
    const joined = await env.core.join(ub, invite.toLowerCase().split('').join(' '));
    expect(joined.partner?.name).toBe('Ana');
    // Both had answered the same first question, so it reveals straight away.
    expect(joined.today.revealed).toBe(true);
    expect(joined.today.partner?.text).toBe('When you bring me tea.');
    expect(joined.today.mine?.text).toBe('Your laugh.');
    expect(env.sent).toEqual([]); // nobody has a push token yet
    const sa = await env.core.state(await env.core.auth(a.token));
    expect(sa.partner?.name).toBe('Sam');
    expect(sa.inviteCode).toBeNull();
    expect(sa.streak).toBe(1);
  });

  it('rejects bad, own, used and missing codes', async () => {
    const env = await linkedCouple();
    const c = await env.core.signup({ name: 'Cy', tz: 'UTC' });
    const uc = await env.core.auth(c.token);
    expect(await code(env.core.join(uc, 'ABC'))).toBe('invalid_code');
    expect(await code(env.core.join(uc, 'ZZZZZZ'))).toBe('invalid_code');
    expect(await code(env.core.join(uc, env.code))).toBe('invalid_code'); // consumed
    const own = await env.core.createInvite(uc);
    expect(await code(env.core.join(uc, own))).toBe('own_code');
    expect(await code(env.core.createInvite(await env.A()))).toBe('already_linked');
    expect(await code(env.core.join(await env.A(), own))).toBe('already_linked');
  });

  it('rejects empty names and bad tokens', async () => {
    const env = setup();
    expect(await code(env.core.signup({ name: '   ', tz: 'UTC' }))).toBe('bad_request');
    expect(await code(env.core.auth('nope'))).toBe('unauthorized');
    expect(await code(env.core.auth('x'.repeat(43)))).toBe('unauthorized');
    const s = await env.core.signup({ name: 'A very long name that keeps going and going', tz: 'Mars/Base' });
    expect(s.state.me.name.length).toBeLessThanOrEqual(30);
    expect(s.state.me.tz).toBe('UTC');
  });
});

describe('the daily question', () => {
  it('hides your partner’s answer until you both answer', async () => {
    const env = await linkedCouple();
    const A = await env.A();
    await env.core.update(await env.B(), { pushToken: 'ExponentPushToken[abcdefghijkl123]' });
    const key = (await env.core.state(A)).today.key;
    const t1 = await env.core.answer(A, key, 'Mornings.');
    expect(t1.partner).toEqual({ answered: false });
    expect(t1.canNudge).toBe(true);
    expect(env.sent.at(-1)?.title).toBe('Ana answered');

    const seenByB = await env.core.thread(await env.B(), key);
    expect(seenByB.partner).toEqual({ answered: true });
    expect(JSON.stringify(seenByB)).not.toContain('Mornings');

    const t2 = await env.core.answer(await env.B(), key, 'Evenings.');
    expect(t2.revealed).toBe(true);
    expect(t2.partner?.text).toBe('Mornings.');
    expect(await code(env.core.answer(A, key, 'Changed my mind'))).toBe('bad_request');
  });

  it('gives each new day the next question and counts a streak', async () => {
    const env = await linkedCouple();
    for (let d = 0; d < 3; d++) {
      const s = await env.core.state(await env.A());
      expect(s.today.questionId).toBe(dailyFor(d).id);
      await env.core.answer(await env.A(), s.today.key, `a${d}`);
      await env.core.answer(await env.B(), s.today.key, `b${d}`);
      env.advance(24);
    }
    let s = await env.core.state(await env.A());
    expect(s.streak).toBe(3); // today not answered yet, streak still alive
    expect(s.bestStreak).toBe(3);
    env.advance(48); // missed two days
    s = await env.core.state(await env.A());
    expect(s.streak).toBe(0);
    expect(s.bestStreak).toBe(3);
    expect(s.daysTogether).toBe(3);
  });

  it('only lets you answer today', async () => {
    const env = await linkedCouple();
    const key = (await env.core.state(await env.A())).today.key;
    env.advance(24);
    expect(await code(env.core.answer(await env.A(), key, 'late'))).toBe('too_soon');
    const future = `day:${addDays(key.slice(4), 5)}`;
    expect(await code(env.core.answer(await env.A(), future, 'early'))).toBe('not_found');
    expect(await code(env.core.answer(await env.A(), 'day:nope', 'x'))).toBe('not_found');
  });

  it('limits nudges and needs a partner', async () => {
    const env = await linkedCouple();
    const A = await env.A();
    const key = (await env.core.state(A)).today.key;
    expect(await code(env.core.nudge(A, key))).toBe('too_soon'); // must answer first
    await env.core.answer(A, key, 'hi');
    const n = await env.core.nudge(A, key);
    expect(n.canNudge).toBe(false);
    expect(await code(env.core.nudge(A, key))).toBe('too_soon');
    env.advance(3.1);
    expect(await code(env.core.nudge(A, key))).toBe('ok');
    const solo = await env.core.signup({ name: 'Solo', tz: 'UTC' });
    expect(await code(env.core.nudge(await env.core.auth(solo.token), solo.state.today.key))).toBe('no_partner');
  });

  it('lets each of you heart the other’s answer once revealed', async () => {
    const env = await linkedCouple();
    const key = (await env.core.state(await env.A())).today.key;
    await env.core.answer(await env.A(), key, 'x');
    expect(await code(env.core.heart(await env.A(), key))).toBe('bad_request');
    await env.core.answer(await env.B(), key, 'y');
    const h = await env.core.heart(await env.A(), key);
    expect(h.heartedByMe).toBe(true);
    expect((await env.core.thread(await env.B(), key)).heartedByPartner).toBe(true);
    const off = await env.core.heart(await env.A(), key, false);
    expect(off.heartedByMe).toBe(false);
  });
});

describe('Plus', () => {
  it('locks pack questions after the free sample, and one subscription covers both', async () => {
    const env = await linkedCouple();
    const p = PACKS[0];
    const free = `pack:${p.id}:${p.questions[0].id}`;
    const paid = `pack:${p.id}:${p.questions[1].id}`;
    expect((await env.core.thread(await env.A(), free)).text).toBe(p.questions[0].text);
    expect(await code(env.core.thread(await env.A(), paid))).toBe('plus_required');
    expect(await code(env.core.answer(await env.B(), paid, 'x'))).toBe('plus_required');

    env.plus.add((await env.A()).id);
    const s = await env.core.syncPlus(await env.A());
    expect(s.plus).toBe(true);
    const sb = await env.core.state(await env.B());
    expect(sb.plus).toBe(true);
    expect(sb.plusFromPartner).toBe(true);
    await env.core.answer(await env.B(), paid, 'B paid answer');
    await env.core.answer(await env.A(), paid, 'A paid answer');
    const prog = await env.core.packProgress(await env.A());
    expect(prog).toEqual([{ packId: p.id, answered: [p.questions[1].id], revealed: [p.questions[1].id] }]);
    const list = await env.core.packThreads(await env.B(), p.id);
    expect(list[0].partner?.text).toBe('A paid answer');

    // Lapsed: started threads stay readable, new ones lock again.
    env.plus.clear();
    await env.core.syncPlus(await env.A());
    expect((await env.core.thread(await env.B(), paid)).revealed).toBe(true);
    expect(await code(env.core.thread(await env.B(), `pack:${p.id}:${p.questions[2].id}`))).toBe('plus_required');
  });

  it('keeps the last known Plus when the store can’t be reached', async () => {
    const env = setup();
    const s = await env.core.signup({ name: 'A', tz: 'UTC' });
    env.plus.add(s.userId);
    expect((await env.core.syncPlus(await env.core.auth(s.token))).plus).toBe(true);
    const broken = new (require('../shared/core').Porchlight)({ store: env.store, now: () => env.clock.t, entitlement: async () => { throw new Error('down'); } });
    expect((await broken.syncPlus(await env.core.auth(s.token))).plus).toBe(true);
    const none = new (require('../shared/core').Porchlight)({ store: env.store });
    const n = await none.signup({ name: 'B', tz: 'UTC' });
    expect((await none.syncPlus(await none.auth(n.token))).plus).toBe(false);
  });

  it('shows a week of history free and the rest with Plus', async () => {
    const env = await linkedCouple();
    for (let d = 0; d < 12; d++) {
      const s = await env.core.state(await env.A());
      await env.core.answer(await env.A(), s.today.key, `a${d}`);
      if (d % 3 !== 0) await env.core.answer(await env.B(), s.today.key, `b${d}`);
      env.advance(24);
    }
    const free = await env.core.history(await env.A());
    expect(free.items.length).toBe(7);
    expect(free.lockedCount).toBe(5);
    expect(free.items[0].day! > free.items[1].day!).toBe(true);
    expect(free.items.filter((i) => !i.revealed).every((i) => i.partner?.text === undefined)).toBe(true);
    env.plus.add((await env.B()).id);
    await env.core.syncPlus(await env.B());
    const all = await env.core.history(await env.A());
    expect(all.items.length).toBe(12);
    expect(all.lockedCount).toBe(0);
    const page2 = await env.core.history(await env.A(), all.items[5].key);
    expect(page2.items.length).toBe(6);
  });
});

describe('leaving and deleting', () => {
  it('unlinking takes your answers with you', async () => {
    const env = await linkedCouple();
    const key = (await env.core.state(await env.A())).today.key;
    await env.core.answer(await env.A(), key, 'mine');
    await env.core.answer(await env.B(), key, 'theirs');
    const left = await env.core.leave(await env.A());
    expect(left.partner).toBeNull();
    expect(left.today.mine).toBeNull();
    const sb = await env.core.state(await env.B());
    expect(sb.partner).toBeNull();
    expect(JSON.stringify(await env.core.history(await env.B()))).not.toContain('mine');
    expect(await code(env.core.leave(await env.A()))).toBe('no_partner');
  });

  it('deleting your account removes your data', async () => {
    const env = await linkedCouple();
    const key = (await env.core.state(await env.A())).today.key;
    await env.core.answer(await env.A(), key, 'secret');
    await env.core.deleteAccount(await env.A());
    expect(await code(env.core.auth(env.a.token))).toBe('unauthorized');
    expect(JSON.stringify(env.store.toJSON())).not.toContain('secret');
    const solo = await env.core.signup({ name: 'S', tz: 'UTC' });
    await env.core.deleteAccount(await env.core.auth(solo.token));
    expect(env.store.couples.size).toBe(1);
  });

  it('round-trips the memory store through JSON', async () => {
    const env = await linkedCouple();
    const { MemoryStore } = require('../shared/store');
    const copy = MemoryStore.fromJSON(JSON.parse(JSON.stringify(env.store.toJSON())));
    expect(copy.toJSON()).toEqual(env.store.toJSON());
  });
});
