import type { Answer, Couple, Invite, Store, Thread, User } from '../../shared/store';

/** The slice of Cloudflare's D1 API this store uses. */
export interface D1Like {
  prepare(sql: string): {
    bind(...v: unknown[]): {
      first<T = Record<string, unknown>>(): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
      run(): Promise<unknown>;
    };
  };
}

type Row = Record<string, any>;
const toUser = (r: Row): User => ({
  id: r.id, tokenHash: r.token_hash, name: r.name, tz: r.tz, coupleId: r.couple_id, pushToken: r.push_token ?? null,
  plusUntil: r.plus_until ?? null, firstRevealSeen: !!r.first_reveal_seen, createdAt: r.created_at,
});
const toThread = (r: Row): Thread => ({ coupleId: r.couple_id, key: r.key, questionId: r.question_id, createdAt: r.created_at, revealedAt: r.revealed_at ?? null, nudgedAt: r.nudged_at ?? null });
const toAnswer = (r: Row): Answer => ({ coupleId: r.couple_id, key: r.key, userId: r.user_id, text: r.text, at: r.at, hearted: !!r.hearted });
const like = (prefix: string) => prefix.replace(/[\\%_]/g, (c) => '\\' + c) + '%';

export class D1Store implements Store {
  constructor(private db: D1Like) {}
  private q(sql: string, ...v: unknown[]) { return this.db.prepare(sql).bind(...v); }

  async userByTokenHash(h: string) { const r = await this.q('SELECT * FROM users WHERE token_hash = ?', h).first<Row>(); return r ? toUser(r) : null; }
  async user(id: string) { const r = await this.q('SELECT * FROM users WHERE id = ?', id).first<Row>(); return r ? toUser(r) : null; }
  async putUser(u: User) {
    await this.q(
      `INSERT INTO users (id, token_hash, name, tz, couple_id, push_token, plus_until, first_reveal_seen, created_at) VALUES (?,?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET token_hash=excluded.token_hash, name=excluded.name, tz=excluded.tz, couple_id=excluded.couple_id,
       push_token=excluded.push_token, plus_until=excluded.plus_until, first_reveal_seen=excluded.first_reveal_seen`,
      u.id, u.tokenHash, u.name, u.tz, u.coupleId, u.pushToken, u.plusUntil, u.firstRevealSeen ? 1 : 0, u.createdAt,
    ).run();
  }
  async deleteUser(id: string) { await this.q('DELETE FROM users WHERE id = ?', id).run(); }
  async couple(id: string) {
    const r = await this.q('SELECT * FROM couples WHERE id = ?', id).first<Row>();
    return r ? ({ id: r.id, tz: r.tz, startDay: r.start_day, createdAt: r.created_at } as Couple) : null;
  }
  async putCouple(c: Couple) {
    await this.q('INSERT INTO couples (id, tz, start_day, created_at) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET tz=excluded.tz, start_day=excluded.start_day', c.id, c.tz, c.startDay, c.createdAt).run();
  }
  async members(coupleId: string) {
    const { results } = await this.q('SELECT * FROM users WHERE couple_id = ? ORDER BY created_at', coupleId).all<Row>();
    return results.map(toUser);
  }
  async invite(code: string) {
    const r = await this.q('SELECT * FROM invites WHERE code = ?', code).first<Row>();
    return r ? ({ code: r.code, coupleId: r.couple_id, createdAt: r.created_at } as Invite) : null;
  }
  async inviteFor(coupleId: string) {
    const r = await this.q('SELECT * FROM invites WHERE couple_id = ? LIMIT 1', coupleId).first<Row>();
    return r ? ({ code: r.code, coupleId: r.couple_id, createdAt: r.created_at } as Invite) : null;
  }
  async putInvite(i: Invite) { await this.q('INSERT INTO invites (code, couple_id, created_at) VALUES (?,?,?)', i.code, i.coupleId, i.createdAt).run(); }
  async deleteInvites(coupleId: string) { await this.q('DELETE FROM invites WHERE couple_id = ?', coupleId).run(); }
  async thread(c: string, k: string) { const r = await this.q('SELECT * FROM threads WHERE couple_id = ? AND key = ?', c, k).first<Row>(); return r ? toThread(r) : null; }
  async putThread(t: Thread) {
    await this.q(
      `INSERT INTO threads (couple_id, key, question_id, created_at, revealed_at, nudged_at) VALUES (?,?,?,?,?,?)
       ON CONFLICT(couple_id, key) DO UPDATE SET question_id=excluded.question_id, revealed_at=excluded.revealed_at, nudged_at=excluded.nudged_at`,
      t.coupleId, t.key, t.questionId, t.createdAt, t.revealedAt, t.nudgedAt,
    ).run();
  }
  async threads(c: string, prefix: string, limit: number, before?: string) {
    const { results } = before === undefined
      ? await this.q("SELECT * FROM threads WHERE couple_id = ? AND key LIKE ? ESCAPE '\\' ORDER BY key DESC LIMIT ?", c, like(prefix), limit).all<Row>()
      : await this.q("SELECT * FROM threads WHERE couple_id = ? AND key LIKE ? ESCAPE '\\' AND key < ? ORDER BY key DESC LIMIT ?", c, like(prefix), before, limit).all<Row>();
    return results.map(toThread);
  }
  async countThreads(c: string, prefix: string, before?: string, revealedOnly = false) {
    const r = await this.q(
      `SELECT COUNT(*) AS n FROM threads WHERE couple_id = ? AND key LIKE ? ESCAPE '\\' AND (? IS NULL OR key < ?) AND (? = 0 OR revealed_at IS NOT NULL)`,
      c, like(prefix), before ?? null, before ?? null, revealedOnly ? 1 : 0,
    ).first<Row>();
    return Number(r?.n ?? 0);
  }
  async answers(c: string, keys: string[]) {
    if (!keys.length) return [];
    const out: Answer[] = [];
    for (let i = 0; i < keys.length; i += 90) {
      const chunk = keys.slice(i, i + 90);
      const { results } = await this.q(`SELECT * FROM answers WHERE couple_id = ? AND key IN (${chunk.map(() => '?').join(',')})`, c, ...chunk).all<Row>();
      out.push(...results.map(toAnswer));
    }
    return out;
  }
  async putAnswer(a: Answer) {
    await this.q(
      `INSERT INTO answers (couple_id, key, user_id, text, at, hearted) VALUES (?,?,?,?,?,?)
       ON CONFLICT(couple_id, key, user_id) DO UPDATE SET text=excluded.text, at=excluded.at, hearted=excluded.hearted`,
      a.coupleId, a.key, a.userId, a.text, a.at, a.hearted ? 1 : 0,
    ).run();
  }
  async revealedDays(c: string, limit: number) {
    const { results } = await this.q("SELECT key FROM threads WHERE couple_id = ? AND key LIKE 'day:%' AND revealed_at IS NOT NULL ORDER BY key DESC LIMIT ?", c, limit).all<Row>();
    return results.map((r) => String(r.key).slice(4));
  }
  async deleteAnswersBy(c: string, userId: string) { await this.q('DELETE FROM answers WHERE couple_id = ? AND user_id = ?', c, userId).run(); }
  async deleteCouple(c: string) {
    await this.q('DELETE FROM answers WHERE couple_id = ?', c).run();
    await this.q('DELETE FROM threads WHERE couple_id = ?', c).run();
    await this.q('DELETE FROM invites WHERE couple_id = ?', c).run();
    await this.q('DELETE FROM couples WHERE id = ?', c).run();
  }
}
