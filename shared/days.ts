/** Calendar days as 'YYYY-MM-DD' strings in a given IANA time zone. */
export type DayKey = string;

export function dayKey(at: Date | number, tz: string): DayKey {
  const d = typeof at === 'number' ? new Date(at) : at;
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  } catch {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  }
}

/** Days since 1970-01-01 for a day key. */
export function dayNumber(key: DayKey): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function addDays(key: DayKey, n: number): DayKey {
  const t = (dayNumber(key) + n) * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Milliseconds until the next local midnight in tz (approximate across DST, good to a minute). */
export function msUntilNextDay(now: number, tz: string): number {
  const today = dayKey(now, tz);
  let lo = now, hi = now + 26 * 3_600_000;
  while (hi - lo > 30_000) {
    const mid = (lo + hi) / 2;
    if (dayKey(mid, tz) === today) lo = mid; else hi = mid;
  }
  return Math.max(0, Math.round(hi - now));
}
