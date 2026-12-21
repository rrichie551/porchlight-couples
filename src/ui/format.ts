const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** '2026-12-20' -> 'Sunday, Dec 20' (or 'Dec 20' when short). */
export function formatDay(key: string, short = false) {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const md = `${MONTHS[m - 1]} ${d}`;
  return short ? md : `${DAYS[dt.getUTCDay()]}, ${md}`;
}

export function untilNext(ms: number) {
  const mins = Math.max(1, Math.round(ms / 60_000));
  if (mins < 60) return `${mins} ${mins === 1 ? 'minute' : 'minutes'}`;
  const h = Math.round(mins / 60);
  return `${h} ${h === 1 ? 'hour' : 'hours'}`;
}
