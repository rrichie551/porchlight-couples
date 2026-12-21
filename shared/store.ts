// Storage the core logic runs on. The server uses D1 (SQLite); the app's offline demo uses memory.
export type User = {
  id: string;
  tokenHash: string;
  name: string;
  tz: string;
  coupleId: string;
  pushToken: string | null;
  plusUntil: number | null; // ms epoch; LIFETIME for lifetime purchases
  firstRevealSeen: boolean;
  createdAt: number;
};
export type Couple = { id: string; tz: string; startDay: string; createdAt: number };
export type Invite = { code: string; coupleId: string; createdAt: number };
export type Thread = { coupleId: string; key: string; questionId: string; createdAt: number; revealedAt: number | null; nudgedAt: number | null };
export type Answer = { coupleId: string; key: string; userId: string; text: string; at: number; hearted: boolean };

export const LIFETIME = 8_000_000_000_000_000;

export interface Store {
  userByTokenHash(hash: string): Promise<User | null>;
  user(id: string): Promise<User | null>;
  putUser(u: User): Promise<void>;
  deleteUser(id: string): Promise<void>;
  couple(id: string): Promise<Couple | null>;
  putCouple(c: Couple): Promise<void>;
  members(coupleId: string): Promise<User[]>;
  invite(code: string): Promise<Invite | null>;
  inviteFor(coupleId: string): Promise<Invite | null>;
  putInvite(i: Invite): Promise<void>;
  deleteInvites(coupleId: string): Promise<void>;
  thread(coupleId: string, key: string): Promise<Thread | null>;
  putThread(t: Thread): Promise<void>;
  /** Threads whose key starts with prefix, newest key first, keys below `before` when given. */
  threads(coupleId: string, prefix: string, limit: number, before?: string): Promise<Thread[]>;
  countThreads(coupleId: string, prefix: string, before?: string, revealedOnly?: boolean): Promise<number>;
  answers(coupleId: string, keys: string[]): Promise<Answer[]>;
  putAnswer(a: Answer): Promise<void>;
  /** Day keys ('YYYY-MM-DD') of revealed daily threads, newest first. */
  revealedDays(coupleId: string, limit: number): Promise<string[]>;
  deleteAnswersBy(coupleId: string, userId: string): Promise<void>;
  /** Removes a couple with its threads, answers and invites. */
  deleteCouple(coupleId: string): Promise<void>;
}

/** In-memory store: tests, web preview and the offline demo build. */
export class MemoryStore implements Store {
  users = new Map<string, User>();
  couples = new Map<string, Couple>();
  invites = new Map<string, Invite>();
  threadMap = new Map<string, Thread>();
  answerMap = new Map<string, Answer>();

  private tk = (c: string, k: string) => `${c}|${k}`;
  private ak = (c: string, k: string, u: string) => `${c}|${k}|${u}`;

  async userByTokenHash(h: string) {
    for (const u of this.users.values()) if (u.tokenHash === h) return { ...u };
    return null;
  }
  async user(id: string) { const u = this.users.get(id); return u ? { ...u } : null; }
  async putUser(u: User) { this.users.set(u.id, { ...u }); }
  async deleteUser(id: string) { this.users.delete(id); }
  async couple(id: string) { const c = this.couples.get(id); return c ? { ...c } : null; }
  async putCouple(c: Couple) { this.couples.set(c.id, { ...c }); }
  async members(coupleId: string) {
    return [...this.users.values()].filter((u) => u.coupleId === coupleId).sort((a, b) => a.createdAt - b.createdAt).map((u) => ({ ...u }));
  }
  async invite(code: string) { const i = this.invites.get(code); return i ? { ...i } : null; }
  async inviteFor(coupleId: string) {
    for (const i of this.invites.values()) if (i.coupleId === coupleId) return { ...i };
    return null;
  }
  async putInvite(i: Invite) { this.invites.set(i.code, { ...i }); }
  async deleteInvites(coupleId: string) {
    for (const [k, i] of this.invites) if (i.coupleId === coupleId) this.invites.delete(k);
  }
  async thread(c: string, k: string) { const t = this.threadMap.get(this.tk(c, k)); return t ? { ...t } : null; }
  async putThread(t: Thread) { this.threadMap.set(this.tk(t.coupleId, t.key), { ...t }); }
  private filtered(c: string, prefix: string, before?: string) {
    return [...this.threadMap.values()]
      .filter((t) => t.coupleId === c && t.key.startsWith(prefix) && (before === undefined || t.key < before))
      .sort((a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : 0));
  }
  async threads(c: string, prefix: string, limit: number, before?: string) {
    return this.filtered(c, prefix, before).slice(0, limit).map((t) => ({ ...t }));
  }
  async countThreads(c: string, prefix: string, before?: string, revealedOnly = false) {
    return this.filtered(c, prefix, before).filter((t) => !revealedOnly || t.revealedAt !== null).length;
  }
  async answers(c: string, keys: string[]) {
    const set = new Set(keys);
    return [...this.answerMap.values()].filter((a) => a.coupleId === c && set.has(a.key)).map((a) => ({ ...a }));
  }
  async putAnswer(a: Answer) { this.answerMap.set(this.ak(a.coupleId, a.key, a.userId), { ...a }); }
  async revealedDays(c: string, limit: number) {
    return this.filtered(c, 'day:').filter((t) => t.revealedAt !== null).slice(0, limit).map((t) => t.key.slice(4));
  }
  async deleteAnswersBy(c: string, userId: string) {
    for (const [k, a] of this.answerMap) if (a.coupleId === c && a.userId === userId) this.answerMap.delete(k);
  }
  async deleteCouple(c: string) {
    this.couples.delete(c);
    for (const [k, t] of this.threadMap) if (t.coupleId === c) this.threadMap.delete(k);
    for (const [k, a] of this.answerMap) if (a.coupleId === c) this.answerMap.delete(k);
    await this.deleteInvites(c);
  }

  toJSON() {
    return {
      users: [...this.users.values()], couples: [...this.couples.values()], invites: [...this.invites.values()],
      threads: [...this.threadMap.values()], answers: [...this.answerMap.values()],
    };
  }
  static fromJSON(j: ReturnType<MemoryStore['toJSON']>) {
    const s = new MemoryStore();
    j.users.forEach((u) => s.users.set(u.id, u));
    j.couples.forEach((c) => s.couples.set(c.id, c));
    j.invites.forEach((i) => s.invites.set(i.code, i));
    j.threads.forEach((t) => s.threadMap.set(`${t.coupleId}|${t.key}`, t));
    j.answers.forEach((a) => s.answerMap.set(`${a.coupleId}|${a.key}|${a.userId}`, a));
    return s;
  }
}
