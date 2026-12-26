/** Calendar day in the user's own time zone, as YYYY-MM-DD. */
export function localDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
// Day arithmetic runs in UTC so daylight-saving changes cannot skip or repeat a day.
const toUtc = (day: string) => { const [y, m, d] = day.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const addDays = (day: string, n: number) => new Date(toUtc(day) + n * 86_400_000).toISOString().slice(0, 10);
export const weekday = (day: string) => (new Date(toUtc(day)).getUTCDay() + 6) % 7; // Monday = 0
export const weekStart = (day: string) => addDays(day, -weekday(day));

export interface StudySession { startedAt: string; day: string; focusS: number; meters: number; tags: string[] }

/** Split seconds evenly across tags; leftover seconds go to the first tags so totals always match. */
export function splitTags(focusS: number, tags: string[]): [string, number][] {
  const t = tags.length ? tags : ['untagged'];
  const each = Math.floor(focusS / t.length);
  const extra = focusS - each * t.length;
  return t.map((tag, i) => [tag, each + (i < extra ? 1 : 0)]);
}

export function byDay(sessions: StudySession[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sessions) out[s.day] = (out[s.day] ?? 0) + s.focusS;
  return out;
}
export function byTag(sessions: StudySession[]): [string, number][] {
  const m = new Map<string, number>();
  for (const s of sessions) for (const [t, n] of splitTags(s.focusS, s.tags)) m.set(t, (m.get(t) ?? 0) + n);
  return [...m].sort((a, b) => b[1] - a[1]);
}
export function byHour(sessions: StudySession[]): number[] {
  const out = Array<number>(24).fill(0);
  for (const s of sessions) out[new Date(s.startedAt).getHours()] += s.focusS;
  return out;
}

/** Top slices plus "other", ready for the pie. */
export function slices(tags: [string, number][], max = 6): [string, number][] {
  if (tags.length <= max) return tags;
  return [...tags.slice(0, max - 1), ['other', tags.slice(max - 1).reduce((s, [, n]) => s + n, 0)]];
}

/** A streak survives until the end of today: studying yesterday but not yet today still counts. */
export function streaks(days: Record<string, number>, today: string): { current: number; best: number } {
  let current = 0;
  let d = days[today] ? today : addDays(today, -1);
  while (days[d]) { current++; d = addDays(d, -1); }
  let best = 0, run = 0, prev = '';
  for (const day of Object.keys(days).filter((k) => days[k] > 0).sort()) {
    run = prev && addDays(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return { current, best };
}

export interface Cell { day: string; seconds: number; level: 0 | 1 | 2 | 3 | 4; future: boolean }
export const level = (s: number): Cell['level'] => (s <= 0 ? 0 : s < 1800 ? 1 : s < 3600 ? 2 : s < 7200 ? 3 : 4);
/** Columns are weeks, rows are Monday to Sunday, ending with the current week. */
export function contributionGrid(days: Record<string, number>, today: string, weeks = 53): Cell[][] {
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(first, w * 7 + d);
      const seconds = days[day] ?? 0;
      return { day, seconds, level: level(seconds), future: day > today };
    }),
  );
}
export function weekTotals(days: Record<string, number>, today: string): { thisWeek: number; lastWeek: number; daily: number[] } {
  const start = weekStart(today);
  const sum = (from: string) => Array.from({ length: 7 }, (_, i) => days[addDays(from, i)] ?? 0);
  const daily = sum(start);
  const add = (a: number[]) => a.reduce((x, y) => x + y, 0);
  return { thisWeek: add(daily), lastWeek: add(sum(addDays(start, -7))), daily };
}
