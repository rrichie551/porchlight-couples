// Porchlight's rules, shared by the sync server and the app's offline demo.
import { addDays, dayKey, dayNumber, isValidTimeZone, msUntilNextDay } from './days';
import { dailyFor, FREE_HISTORY_DAYS, isFreePackQuestion, pack, question } from './library';
import { LIFETIME, type Answer, type Couple, type Store, type Thread, type User } from './store';
import { ApiError, LIMITS, type CoupleState, type HistoryPage, type PackProgress, type ThreadView } from './types';

export type Entitlement = { active: boolean; until: number | null };
export type Notice = { title: string; body: string; data?: Record<string, string> };

export type CoreDeps = {
  store: Store;
  now?: () => number;
  /** Asks the store (RevenueCat) whether this user has Plus. Without it, Plus is never granted. */
  entitlement?: (userId: string) => Promise<Entitlement>;
  /** Sends a push notification. Best effort; failures are ignored. */
  notify?: (pushToken: string, n: Notice) => Promise<void>;
};

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O, so codes read cleanly aloud
const NUDGE_EVERY_MS = 3 * 3_600_000;
const HISTORY_PAGE = 30;

function randomBytes(n: number) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}
function b64url(bytes: Uint8Array) {
  let s = '';
  bytes.forEach((x) => (s += String.fromCharCode(x)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function sha256(text: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return b64url(new Uint8Array(d));
}
export const newId = () => b64url(randomBytes(12));
export function newCode() {
  const b = randomBytes(6);
  return [...b].map((x) => CODE_ALPHABET[x % CODE_ALPHABET.length]).join('');
}
export function normalizeCode(raw: unknown) {
  return typeof raw === 'string' ? raw.toUpperCase().replace(/[^A-Z]/g, '') : '';
}

function cleanName(raw: unknown) {
  const s = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';
  if (!s) throw new ApiError('bad_request', 'Please add a name.');
  return [...s].slice(0, LIMITS.name).join('');
}
function cleanAnswer(raw: unknown) {
  const s = typeof raw === 'string' ? raw.replace(/\r\n/g, '\n').trim() : '';
  if (!s) throw new ApiError('bad_request', 'Write a few words first.');
  if ([...s].length > LIMITS.answer) throw new ApiError('bad_request', 'That answer is a little long.');
  return s;
}

type ParsedKey = { type: 'day'; day: string } | { type: 'pack'; packId: string; questionId: string };
export function parseKey(key: unknown): ParsedKey {
  if (typeof key !== 'string') throw new ApiError('bad_request', 'Unknown question.');
  const d = /^day:(\d{4}-\d{2}-\d{2})$/.exec(key);
  if (d) return { type: 'day', day: d[1] };
  const p = /^pack:([a-z-]{1,40}):([a-z0-9]{1,12})$/.exec(key);
  if (p) {
    const pk = pack(p[1]);
    if (pk && pk.questions.some((q) => q.id === p[2])) return { type: 'pack', packId: p[1], questionId: p[2] };
  }
  throw new ApiError('not_found', 'Unknown question.', 404);
}
export const dayThreadKey = (day: string) => `day:${day}`;
export const packThreadKey = (packId: string, questionId: string) => `pack:${packId}:${questionId}`;

export class Porchlight {
  private store: Store;
  private now: () => number;
  constructor(private deps: CoreDeps) {
    this.store = deps.store;
    this.now = deps.now ?? (() => Date.now());
  }

  // ---------- accounts ----------

  async signup(input: { name: unknown; tz: unknown }) {
    const name = cleanName(input.name);
    const tz = isValidTimeZone(input.tz) ? input.tz : 'UTC';
    const now = this.now();
    const token = b64url(randomBytes(32));
    const couple: Couple = { id: newId(), tz, startDay: dayKey(now, tz), createdAt: now };
    const user: User = { id: newId(), tokenHash: await sha256(token), name, tz, coupleId: couple.id, pushToken: null, plusUntil: null, firstRevealSeen: false, createdAt: now };
    await this.store.putCouple(couple);
    await this.store.putUser(user);
    return { token, userId: user.id, state: await this.state(user) };
  }

  async auth(token: unknown): Promise<User> {
    if (typeof token !== 'string' || token.length < 20 || token.length > 100) throw new ApiError('unauthorized', 'Please sign in again.', 401);
    const u = await this.store.userByTokenHash(await sha256(token));
    if (!u) throw new ApiError('unauthorized', 'Please sign in again.', 401);
    return u;
  }

  async update(user: User, patch: { name?: unknown; tz?: unknown; pushToken?: unknown; firstRevealSeen?: unknown }) {
    const next = { ...user };
    if (patch.name !== undefined) next.name = cleanName(patch.name);
    if (patch.tz !== undefined && isValidTimeZone(patch.tz)) next.tz = patch.tz;
    if (patch.pushToken !== undefined) {
      next.pushToken = typeof patch.pushToken === 'string' && /^(Expo|Exponent)PushToken\[[\w-]{10,80}\]$/.test(patch.pushToken) ? patch.pushToken : null;
    }
    if (patch.firstRevealSeen === true) next.firstRevealSeen = true;
    await this.store.putUser(next);
    return this.state(next);
  }

  async deleteAccount(user: User) {
    const members = await this.store.members(user.coupleId);
    if (members.length <= 1) {
      await this.store.deleteCouple(user.coupleId);
    } else {
      await this.store.deleteAnswersBy(user.coupleId, user.id);
      await this.store.deleteInvites(user.coupleId);
    }
    await this.store.deleteUser(user.id);
  }

  // ---------- linking ----------

  async createInvite(user: User) {
    const members = await this.store.members(user.coupleId);
    if (members.length >= 2) throw new ApiError('already_linked', 'You’re already linked with your partner.');
    const existing = await this.store.inviteFor(user.coupleId);
    if (existing) return existing.code;
    for (let i = 0; i < 8; i++) {
      const code = newCode();
      if (!(await this.store.invite(code))) {
        await this.store.putInvite({ code, coupleId: user.coupleId, createdAt: this.now() });
        return code;
      }
    }
    throw new ApiError('server', 'Couldn’t make a code. Try again.', 500);
  }

  async join(user: User, rawCode: unknown) {
    const code = normalizeCode(rawCode);
    if (code.length !== 6) throw new ApiError('invalid_code', 'Codes are 6 letters.');
    const inv = await this.store.invite(code);
    if (!inv) throw new ApiError('invalid_code', 'That code didn’t work. Check it with your partner.');
    if (inv.coupleId === user.coupleId) throw new ApiError('own_code', 'That’s your own code. Send it to your partner.');
    const mine = await this.store.members(user.coupleId);
    if (mine.length >= 2) throw new ApiError('already_linked', 'You’re already linked. Unlink in Settings first.');
    const target = await this.store.couple(inv.coupleId);
    const theirs = target ? await this.store.members(target.id) : [];
    if (!target || theirs.length === 0) throw new ApiError('invalid_code', 'That code has expired.');
    if (theirs.length >= 2) throw new ApiError('code_taken', 'That code has already been used.');

    // Keep the joiner's answer to today's question if both of you got the same one.
    const today = dayKey(this.now(), target.tz);
    const key = dayThreadKey(today);
    const myThread = await this.store.thread(user.coupleId, key);
    const [myAnswer] = myThread ? (await this.store.answers(user.coupleId, [key])).filter((a) => a.userId === user.id) : [];

    await this.store.deleteCouple(user.coupleId);
    const moved: User = { ...user, coupleId: target.id };
    await this.store.putUser(moved);
    await this.store.deleteInvites(target.id);

    const thread = await this.ensureDayThread(target, today);
    if (myAnswer && myThread && myThread.questionId === thread.questionId) {
      await this.store.putAnswer({ ...myAnswer, coupleId: target.id });
      await this.maybeReveal(target.id, thread);
    }
    const partner = theirs[0];
    if (partner.pushToken) {
      await this.send(partner.pushToken, { title: `${moved.name} joined you`, body: 'Your porchlight is on. Answer today’s question together.', data: { screen: 'today' } });
    }
    return this.state(moved);
  }

  async leave(user: User) {
    const members = await this.store.members(user.coupleId);
    if (members.length < 2) throw new ApiError('no_partner', 'You’re not linked with anyone yet.');
    await this.store.deleteAnswersBy(user.coupleId, user.id);
    const now = this.now();
    const couple: Couple = { id: newId(), tz: user.tz, startDay: dayKey(now, user.tz), createdAt: now };
    await this.store.putCouple(couple);
    const moved = { ...user, coupleId: couple.id };
    await this.store.putUser(moved);
    return this.state(moved);
  }

  // ---------- plus ----------

  private hasPlus(u: User | null | undefined) {
    return !!u && u.plusUntil !== null && u.plusUntil > this.now();
  }

  async syncPlus(user: User) {
    if (!this.deps.entitlement) return this.state(user);
    let ent: Entitlement;
    try {
      ent = await this.deps.entitlement(user.id);
    } catch {
      return this.state(user); // keep what we knew if the store is unreachable
    }
    const next = { ...user, plusUntil: ent.active ? ent.until ?? LIFETIME : null };
    await this.store.putUser(next);
    return this.state(next);
  }

  private async couplePlus(members: User[]) {
    return members.some((m) => this.hasPlus(m));
  }

  // ---------- questions ----------

  private async ensureDayThread(couple: Couple, day: string): Promise<Thread> {
    const key = dayThreadKey(day);
    const t = await this.store.thread(couple.id, key);
    if (t) return t;
    const n = dayNumber(day) - dayNumber(couple.startDay);
    const fresh: Thread = { coupleId: couple.id, key, questionId: dailyFor(n).id, createdAt: this.now(), revealedAt: null, nudgedAt: null };
    await this.store.putThread(fresh);
    return fresh;
  }

  private async maybeReveal(coupleId: string, thread: Thread) {
    if (thread.revealedAt !== null) return thread;
    const members = await this.store.members(coupleId);
    if (members.length < 2) return thread;
    const answers = await this.store.answers(coupleId, [thread.key]);
    if (members.every((m) => answers.some((a) => a.userId === m.id))) {
      const next = { ...thread, revealedAt: this.now() };
      await this.store.putThread(next);
      return next;
    }
    return thread;
  }

  private view(thread: Thread, me: User, partner: User | null, answers: Answer[]): ThreadView {
    const q = question(thread.questionId);
    const mine = answers.find((a) => a.userId === me.id && a.key === thread.key) ?? null;
    const theirs = partner ? answers.find((a) => a.userId === partner.id && a.key === thread.key) ?? null : null;
    const revealed = thread.revealedAt !== null && !!mine && !!theirs;
    const parsed = parseKey(thread.key);
    return {
      key: thread.key,
      questionId: thread.questionId,
      text: q?.text ?? '',
      kind: q?.kind,
      packId: parsed.type === 'pack' ? parsed.packId : undefined,
      day: parsed.type === 'day' ? parsed.day : undefined,
      mine: mine ? { text: mine.text, at: mine.at } : null,
      partner: partner ? (revealed && theirs ? { answered: true, text: theirs.text, at: theirs.at } : { answered: !!theirs }) : null,
      revealed,
      heartedByMe: !!(revealed && theirs?.hearted),
      heartedByPartner: !!(revealed && mine?.hearted),
      canNudge: !!partner && !!mine && !theirs && (thread.nudgedAt === null || this.now() - thread.nudgedAt >= NUDGE_EVERY_MS),
    };
  }

  private async context(user: User) {
    const couple = await this.store.couple(user.coupleId);
    if (!couple) throw new ApiError('unauthorized', 'Please sign in again.', 401);
    const members = await this.store.members(couple.id);
    const partner = members.find((m) => m.id !== user.id) ?? null;
    return { couple, members, partner };
  }

  /** Finds or opens the thread for a key, checking it may be answered by this couple. */
  private async resolveThread(user: User, key: unknown, forWrite: boolean) {
    const ctx = await this.context(user);
    const p = parseKey(key);
    let thread: Thread | null;
    if (p.type === 'day') {
      const today = dayKey(this.now(), ctx.couple.tz);
      if (p.day > today) throw new ApiError('not_found', 'That question isn’t out yet.', 404);
      if (forWrite && p.day !== today) throw new ApiError('too_soon', 'That day has passed. Today’s question is waiting.');
      thread = p.day === today ? await this.ensureDayThread(ctx.couple, today) : await this.store.thread(ctx.couple.id, dayThreadKey(p.day));
      if (!thread) throw new ApiError('not_found', 'Nothing was answered that day.', 404);
    } else {
      thread = await this.store.thread(ctx.couple.id, packThreadKey(p.packId, p.questionId));
      const free = isFreePackQuestion(p.packId, p.questionId);
      if (!free && !(await this.couplePlus(ctx.members))) {
        // Already-started threads stay readable; new ones need Plus.
        if (!thread || forWrite) throw new ApiError('plus_required', 'This question is part of Porchlight Plus.', 402);
      }
      if (!thread) {
        thread = { coupleId: ctx.couple.id, key: packThreadKey(p.packId, p.questionId), questionId: p.questionId, createdAt: this.now(), revealedAt: null, nudgedAt: null };
        await this.store.putThread(thread);
      }
    }
    return { ...ctx, thread };
  }

  async thread(user: User, key: unknown) {
    const { thread, partner } = await this.resolveThread(user, key, false);
    return this.view(thread, user, partner, await this.store.answers(user.coupleId, [thread.key]));
  }

  async answer(user: User, key: unknown, rawText: unknown) {
    const text = cleanAnswer(rawText);
    const { thread, partner } = await this.resolveThread(user, key, true);
    const existing = (await this.store.answers(user.coupleId, [thread.key])).find((a) => a.userId === user.id);
    if (existing && thread.revealedAt !== null) throw new ApiError('bad_request', 'Answers can’t change once they’re revealed.');
    await this.store.putAnswer({ coupleId: user.coupleId, key: thread.key, userId: user.id, text, at: this.now(), hearted: existing?.hearted ?? false });
    const after = await this.maybeReveal(user.coupleId, thread);
    if (partner?.pushToken && !existing) {
      const q = question(thread.questionId)?.text ?? '';
      if (after.revealedAt !== null) {
        await this.send(partner.pushToken, { title: 'Your answers are in', body: `See what ${user.name} said.`, data: { key: thread.key } });
      } else {
        await this.send(partner.pushToken, { title: `${user.name} answered`, body: `Answer too, and you’ll both see. “${q}”`, data: { key: thread.key } });
      }
    }
    return this.view(after, user, partner, await this.store.answers(user.coupleId, [thread.key]));
  }

  async heart(user: User, key: unknown, on: unknown = true) {
    const { thread, partner } = await this.resolveThread(user, key, false);
    if (!partner || thread.revealedAt === null) throw new ApiError('bad_request', 'You can heart an answer once it’s revealed.');
    const answers = await this.store.answers(user.coupleId, [thread.key]);
    const theirs = answers.find((a) => a.userId === partner.id);
    if (!theirs) throw new ApiError('bad_request', 'Nothing to heart yet.');
    const hearted = on !== false;
    if (theirs.hearted !== hearted) {
      await this.store.putAnswer({ ...theirs, hearted });
      if (hearted && partner.pushToken) await this.send(partner.pushToken, { title: `${user.name} loved your answer`, body: question(thread.questionId)?.text ?? '', data: { key: thread.key } });
    }
    return this.view(thread, user, partner, await this.store.answers(user.coupleId, [thread.key]));
  }

  async nudge(user: User, key: unknown) {
    const { thread, partner } = await this.resolveThread(user, key, false);
    const v = this.view(thread, user, partner, await this.store.answers(user.coupleId, [thread.key]));
    if (!partner) throw new ApiError('no_partner', 'Invite your partner first.');
    if (!v.canNudge) throw new ApiError('too_soon', 'You nudged recently. Give it a little time.');
    const next = { ...thread, nudgedAt: this.now() };
    await this.store.putThread(next);
    if (partner.pushToken) await this.send(partner.pushToken, { title: `${user.name} is waiting on you`, body: 'They answered. Answer too and see what they said.', data: { key: thread.key } });
    return { ...v, canNudge: false, delivered: !!partner.pushToken };
  }

  // ---------- views ----------

  private streaks(days: string[], today: string) {
    const set = new Set(days);
    let start = set.has(today) ? today : set.has(addDays(today, -1)) ? addDays(today, -1) : null;
    let streak = 0;
    while (start && set.has(start)) { streak++; start = addDays(start, -1); }
    let best = 0, run = 0, prev: string | null = null;
    for (const d of [...days].sort()) {
      run = prev && addDays(prev, 1) === d ? run + 1 : 1;
      best = Math.max(best, run);
      prev = d;
    }
    return { streak, best: Math.max(best, streak) };
  }

  async state(user: User): Promise<CoupleState> {
    const { couple, members, partner } = await this.context(user);
    const now = this.now();
    const today = dayKey(now, couple.tz);
    const thread = await this.maybeReveal(couple.id, await this.ensureDayThread(couple, today));
    const answers = await this.store.answers(couple.id, [thread.key]);
    const days = await this.store.revealedDays(couple.id, 2000);
    const { streak, best } = this.streaks(days, today);
    const invite = partner ? null : await this.store.inviteFor(couple.id);
    const mePlus = this.hasPlus(user);
    return {
      me: { id: user.id, name: user.name, tz: user.tz },
      partner: partner ? { id: partner.id, name: partner.name } : null,
      inviteCode: invite?.code ?? null,
      plus: mePlus || this.hasPlus(partner),
      plusFromPartner: !mePlus && this.hasPlus(partner),
      streak,
      bestStreak: best,
      daysTogether: days.length,
      firstRevealSeen: user.firstRevealSeen,
      today: this.view(thread, user, partner, answers),
      nextQuestionInMs: msUntilNextDay(now, couple.tz),
    };
  }

  /** Past daily questions, newest first. Free couples see the last week. */
  async history(user: User, before?: unknown): Promise<HistoryPage> {
    const { couple, members, partner } = await this.context(user);
    const today = dayKey(this.now(), couple.tz);
    const plus = await this.couplePlus(members);
    const floor = dayThreadKey(addDays(today, -FREE_HISTORY_DAYS));
    let beforeKey = typeof before === 'string' && /^day:\d{4}-\d{2}-\d{2}$/.test(before) ? before : dayThreadKey(today);
    if (beforeKey > dayThreadKey(today)) beforeKey = dayThreadKey(today);
    let threads = await this.store.threads(couple.id, 'day:', HISTORY_PAGE + 1, beforeKey);
    const answers = await this.store.answers(couple.id, threads.map((t) => t.key));
    threads = threads.filter((t) => answers.some((a) => a.key === t.key));
    let lockedCount = 0;
    if (!plus) {
      const visible = threads.filter((t) => t.key >= floor);
      const older = await this.store.threads(couple.id, 'day:', 2000, floor);
      const olderAnswers = await this.store.answers(couple.id, older.map((t) => t.key));
      lockedCount = older.filter((t) => olderAnswers.some((a) => a.key === t.key)).length;
      threads = visible;
    }
    return { items: threads.slice(0, HISTORY_PAGE).map((t) => this.view(t, user, partner, answers)), lockedCount };
  }

  async packProgress(user: User): Promise<PackProgress[]> {
    const threads = await this.store.threads(user.coupleId, 'pack:', 5000);
    const answers = await this.store.answers(user.coupleId, threads.map((t) => t.key));
    const by = new Map<string, PackProgress>();
    for (const t of threads) {
      const p = parseKey(t.key);
      if (p.type !== 'pack') continue;
      const row = by.get(p.packId) ?? { packId: p.packId, answered: [], revealed: [] };
      if (answers.some((a) => a.key === t.key && a.userId === user.id)) row.answered.push(p.questionId);
      if (t.revealedAt !== null) row.revealed.push(p.questionId);
      by.set(p.packId, row);
    }
    return [...by.values()];
  }

  /** Pack threads with any answers, so partners can see what the other started. */
  async packThreads(user: User, packId: string) {
    const { partner } = await this.context(user);
    const threads = await this.store.threads(user.coupleId, `pack:${packId}:`, 200);
    const answers = await this.store.answers(user.coupleId, threads.map((t) => t.key));
    return threads.map((t) => this.view(t, user, partner, answers));
  }

  private async send(token: string, n: Notice) {
    if (!this.deps.notify) return;
    try { await this.deps.notify(token, n); } catch { /* best effort */ }
  }
}
