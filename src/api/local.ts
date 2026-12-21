// Runs Porchlight's real rules on the device, with a stand-in partner.
// Used by the web preview, development builds without a server, and CI device tests. Never in store builds.
import { Porchlight } from '../../shared/core';
import { MemoryStore, LIFETIME, type User } from '../../shared/store';
import { ApiError } from '../../shared/types';
import type { Api } from './Api';

const PARTNER_ANSWERS = [
  'Honestly? When you hum while you cook. It makes the whole flat feel like home.',
  'The way you always save me the last bite, even when you pretend you don’t want it.',
  'A slow morning, coffee on the step, nowhere to be.',
  'I think about that night we got lost and ended up somewhere better.',
  'More of this. Just us, talking like this.',
];

export type LocalOptions = {
  store?: MemoryStore;
  now?: () => number;
  /** Simulated partner: joins when you share a code and answers a moment after you do. */
  partner?: { name: string; joinAfterMs: number; answerAfterMs: number } | null;
  persist?: (store: MemoryStore, partnerToken: string | null) => void;
  plus?: () => boolean;
};

export class LocalApi implements Api {
  readonly store: MemoryStore;
  readonly core: Porchlight;
  private token: string | null = null;
  private partnerToken: string | null = null;
  private joining = false;
  private timers: ReturnType<typeof setTimeout>[] = [];
  onChange?: () => void;

  constructor(private opts: LocalOptions = {}) {
    this.store = opts.store ?? new MemoryStore();
    this.core = new Porchlight({
      store: this.store,
      now: opts.now,
      entitlement: async () => ({ active: !!opts.plus?.(), until: opts.plus?.() ? LIFETIME : null }),
    });
  }
  setToken(t: string | null) { this.token = t; }
  setPartnerToken(t: string | null) { this.partnerToken = t; }

  private async me(): Promise<User> {
    if (!this.token) throw new ApiError('unauthorized', 'Please sign in again.', 401);
    return this.core.auth(this.token);
  }
  private async done<T>(v: Promise<T>): Promise<T> {
    const out = await v;
    this.opts.persist?.(this.store, this.partnerToken);
    return out;
  }
  private later(ms: number, fn: () => Promise<void>) {
    this.timers.push(setTimeout(() => { fn().then(() => { this.opts.persist?.(this.store, this.partnerToken); this.onChange?.(); }).catch(() => {}); }, ms));
  }
  dispose() { this.timers.forEach(clearTimeout); }

  async signup(name: string, tz: string) { return this.done(this.core.signup({ name, tz })); }
  async state() { return this.done(this.core.state(await this.me())); }
  async update(patch: object) { return this.done(this.core.update(await this.me(), patch)); }
  async invite() {
    const code = await this.done(this.core.createInvite(await this.me()));
    const p = this.opts.partner;
    if (p && !this.partnerToken && !this.joining) {
      this.joining = true;
      this.later(p.joinAfterMs, async () => {
        try {
          const s = await this.core.signup({ name: p.name, tz: (await this.me()).tz });
          await this.core.join(await this.core.auth(s.token), code);
          this.partnerToken = s.token;
        } finally {
          this.joining = false;
        }
      });
    }
    return code;
  }
  async join(code: string) { return this.done(this.core.join(await this.me(), code)); }
  async leave() { return this.done(this.core.leave(await this.me())); }
  async thread(key: string) { return this.done(this.core.thread(await this.me(), key)); }
  async answer(key: string, text: string) {
    const out = await this.done(this.core.answer(await this.me(), key, text));
    const p = this.opts.partner;
    if (p && this.partnerToken && out.partner && !out.partner.answered) {
      const n = Math.abs([...key].reduce((h, c) => h * 31 + c.charCodeAt(0), 7)) % PARTNER_ANSWERS.length;
      this.later(p.answerAfterMs, async () => {
        await this.core.answer(await this.core.auth(this.partnerToken!), key, PARTNER_ANSWERS[n]);
      });
    }
    return out;
  }
  async heart(key: string, on: boolean) { return this.done(this.core.heart(await this.me(), key, on)); }
  async nudge(key: string) { return this.done(this.core.nudge(await this.me(), key)); }
  async history(before?: string) { return this.core.history(await this.me(), before); }
  async packs() { return this.core.packProgress(await this.me()); }
  async pack(id: string) { return this.core.packThreads(await this.me(), id); }
  async syncPlus() { return this.done(this.core.syncPlus(await this.me())); }
  async deleteMe() { await this.done(this.core.deleteAccount(await this.me())); }
}
