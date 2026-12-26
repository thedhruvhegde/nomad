export interface PomodoroConfig { enabled: boolean; focus: number; rest: number; longRest: number; every: number } // minutes
export const DEFAULT_POMODORO: PomodoroConfig = { enabled: true, focus: 25, rest: 5, longRest: 15, every: 4 };
export interface Phase { kind: 'focus' | 'rest'; seconds: number }

/** Lay out a study goal as focus blocks with breaks between them. Never ends on a break. */
export function planPhases(focusMinutes: number, c: PomodoroConfig): Phase[] {
  if (!c.enabled || focusMinutes <= c.focus) return [{ kind: 'focus', seconds: focusMinutes * 60 }];
  const out: Phase[] = [];
  let left = focusMinutes, round = 0;
  while (left > 0) {
    let block = Math.min(left, c.focus);
    // Fold a tiny leftover into this block instead of taking a break for it.
    if (left - block > 0 && left - block < 5) block = left;
    out.push({ kind: 'focus', seconds: block * 60 });
    left -= block;
    round++;
    if (left > 0) out.push({ kind: 'rest', seconds: (round % c.every === 0 ? c.longRest : c.rest) * 60 });
  }
  return out;
}

export interface Clock { startedAt: number; pausedAt: number | null; pausedMs: number } // epoch ms

/** Everything is derived from timestamps, so locking the phone or killing the app loses nothing. */
export const elapsedSeconds = (c: Clock, now: number) => Math.max(0, ((c.pausedAt ?? now) - c.startedAt - c.pausedMs) / 1000);

export interface Tick { index: number; phase: Phase; remaining: number; focused: number; done: boolean }
export function tick(phases: Phase[], elapsed: number): Tick {
  let left = elapsed, focused = 0;
  for (let i = 0; i < phases.length; i++) {
    const p = phases[i];
    if (left < p.seconds) return { index: i, phase: p, remaining: p.seconds - left, focused: focused + (p.kind === 'focus' ? left : 0), done: false };
    left -= p.seconds;
    if (p.kind === 'focus') focused += p.seconds;
  }
  const last = phases.length - 1;
  return { index: last, phase: phases[last], remaining: 0, focused, done: true };
}
export const totalSeconds = (phases: Phase[]) => phases.reduce((s, p) => s + p.seconds, 0);

export function clockText(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  const mm = String(m).padStart(2, '0'), ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
export function duration(seconds: number): string {
  const m = Math.round(seconds / 60);
  if (m >= 6000) return `${Math.round(m / 60)}h`;
  return m < 60 ? `${m}m` : m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`;
}
