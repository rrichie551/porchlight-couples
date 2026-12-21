import type { CoupleState, HistoryPage, PackProgress, ThreadView } from '../../shared/types';

export interface Api {
  signup(name: string, tz: string): Promise<{ token: string; userId: string; state: CoupleState }>;
  state(): Promise<CoupleState>;
  update(patch: { name?: string; tz?: string; pushToken?: string | null; firstRevealSeen?: boolean }): Promise<CoupleState>;
  invite(): Promise<string>;
  join(code: string): Promise<CoupleState>;
  leave(): Promise<CoupleState>;
  thread(key: string): Promise<ThreadView>;
  answer(key: string, text: string): Promise<ThreadView>;
  heart(key: string, on: boolean): Promise<ThreadView>;
  nudge(key: string): Promise<ThreadView & { delivered?: boolean }>;
  history(before?: string): Promise<HistoryPage>;
  packs(): Promise<PackProgress[]>;
  pack(id: string): Promise<ThreadView[]>;
  syncPlus(): Promise<CoupleState>;
  deleteMe(): Promise<void>;
  setToken(token: string | null): void;
}
