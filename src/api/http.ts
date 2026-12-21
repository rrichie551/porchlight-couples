import { ApiError, type ApiErrorCode } from '../../shared/types';
import type { Api } from './Api';

export class HttpApi implements Api {
  private token: string | null = null;
  constructor(private base: string) {}
  setToken(t: string | null) { this.token = t; }

  private async call<T>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<T> {
    let res: Response;
    try {
      res = await fetch(this.base.replace(/\/$/, '') + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError('server', 'Can’t reach Porchlight. Check your connection.', 0);
    }
    const json = (await res.json().catch(() => ({}))) as any;
    if (!res.ok) throw new ApiError((json.error as ApiErrorCode) ?? 'server', json.message ?? 'Something went wrong.', res.status);
    return json as T;
  }

  signup(name: string, tz: string) { return this.call<any>('POST', '/v1/signup', { name, tz }); }
  state() { return this.call<any>('GET', '/v1/state'); }
  update(patch: object) { return this.call<any>('POST', '/v1/me', patch); }
  async invite() { return (await this.call<{ code: string }>('POST', '/v1/invite', {})).code; }
  join(code: string) { return this.call<any>('POST', '/v1/join', { code }); }
  leave() { return this.call<any>('POST', '/v1/leave', {}); }
  thread(key: string) { return this.call<any>('GET', `/v1/thread?key=${encodeURIComponent(key)}`); }
  answer(key: string, text: string) { return this.call<any>('POST', '/v1/answer', { key, text }); }
  heart(key: string, on: boolean) { return this.call<any>('POST', '/v1/heart', { key, on }); }
  nudge(key: string) { return this.call<any>('POST', '/v1/nudge', { key }); }
  history(before?: string) { return this.call<any>('GET', `/v1/history${before ? `?before=${encodeURIComponent(before)}` : ''}`); }
  packs() { return this.call<any>('GET', '/v1/packs'); }
  pack(id: string) { return this.call<any>('GET', `/v1/pack?id=${encodeURIComponent(id)}`); }
  syncPlus() { return this.call<any>('POST', '/v1/plus/sync', {}); }
  async deleteMe() { await this.call('DELETE', '/v1/me'); }
}
