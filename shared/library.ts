import content from './content/questions.json';

export type QuestionKind = 'light' | 'deep' | 'fun' | 'memory' | 'future';
export type DailyQuestion = { id: string; text: string; kind: QuestionKind };
export type PackQuestion = { id: string; text: string };
export type Pack = { id: string; title: string; blurb: string; questions: PackQuestion[] };

const tidy = (s: string) => s.replace(/'/g, '\u2019');

export const DAILY: DailyQuestion[] = (content.daily as DailyQuestion[]).map((q) => ({ ...q, text: tidy(q.text) }));
export const PACKS: Pack[] = (content.packs as Pack[]).map((p) => ({
  ...p,
  title: tidy(p.title),
  blurb: tidy(p.blurb),
  questions: p.questions.map((q) => ({ ...q, text: tidy(q.text) })),
}));

/** How many questions in each pack are free to try. */
export const FREE_PER_PACK = 1;
/** How many days of history free couples can see. */
export const FREE_HISTORY_DAYS = 7;

const byId = new Map<string, { text: string; kind?: QuestionKind; packId?: string; index: number }>();
DAILY.forEach((q, i) => byId.set(q.id, { text: q.text, kind: q.kind, index: i }));
PACKS.forEach((p) => p.questions.forEach((q, i) => byId.set(q.id, { text: q.text, packId: p.id, index: i })));

export function question(id: string) {
  return byId.get(id) ?? null;
}

/** The daily question for the n-th day of a couple's time together (day 0 = their first day). */
export function dailyFor(n: number): DailyQuestion {
  const len = DAILY.length;
  return DAILY[((n % len) + len) % len];
}

export function pack(id: string): Pack | null {
  return PACKS.find((p) => p.id === id) ?? null;
}

export function isFreePackQuestion(packId: string, questionId: string): boolean {
  const p = pack(packId);
  if (!p) return false;
  const i = p.questions.findIndex((q) => q.id === questionId);
  return i >= 0 && i < FREE_PER_PACK;
}

export const PACK_QUESTION_COUNT = PACKS.reduce((n, p) => n + p.questions.length, 0);
