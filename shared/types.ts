// Shapes shared by the app and the sync server.
import type { QuestionKind } from './library';

export type Member = { id: string; name: string };

export type ThreadView = {
  key: string; // 'day:2026-12-20' or 'pack:<packId>:<questionId>'
  questionId: string;
  text: string;
  kind?: QuestionKind;
  packId?: string;
  day?: string;
  mine: { text: string; at: number } | null;
  partner: { answered: boolean; text?: string; at?: number } | null; // null when no partner yet
  revealed: boolean;
  heartedByMe: boolean;
  heartedByPartner: boolean;
  canNudge: boolean;
};

export type CoupleState = {
  me: Member & { tz: string };
  partner: Member | null;
  inviteCode: string | null;
  plus: boolean;
  plusFromPartner: boolean;
  streak: number;
  bestStreak: number;
  daysTogether: number; // days both answered, ever
  firstRevealSeen: boolean;
  today: ThreadView;
  nextQuestionInMs: number;
};

export type HistoryPage = { items: ThreadView[]; lockedCount: number };
export type PackProgress = { packId: string; answered: string[]; revealed: string[] };

export type ApiErrorCode =
  | 'unauthorized'
  | 'bad_request'
  | 'not_found'
  | 'invalid_code'
  | 'own_code'
  | 'already_linked'
  | 'code_taken'
  | 'plus_required'
  | 'no_partner'
  | 'too_soon'
  | 'server';

export class ApiError extends Error {
  constructor(public code: ApiErrorCode, message?: string, public status = 400) {
    super(message ?? code);
  }
}

export const LIMITS = { name: 30, answer: 1200 };
