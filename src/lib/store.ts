import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { useSyncExternalStore } from 'react';
import { DEFAULT_POMODORO, elapsedSeconds, planPhases, tick, totalSeconds, type Clock, type Phase, type PomodoroConfig } from '../core/pomodoro';
import { positionAt, type PathPoint, type Route } from '../core/route';
import { localDay, type StudySession } from '../core/stats';

export interface Trip {
  id: string; from: number; to: number; path: PathPoint[]; seconds: number; meters: number;
  estimated: boolean; drivenS: number; createdAt: string; arrivedAt: string | null;
}
export interface Session extends StudySession { id: string; tripId: string | null; endedAt: string }
export interface Active { tripId: string; phases: Phase[]; clock: Clock; tags: string[] }
export interface State {
  home: number | null;
  trips: Trip[];
  sessions: Session[];
  active: Active | null;
  tags: string[];
  minutes: number;
  pomodoro: PomodoroConfig;
  alerts: boolean;
  haptics: boolean;
  /** Ids the server has accepted or permanently refused. Everything else is still queued. */
  sent: Record<string, 'ok' | 'refused'>;
}

const EMPTY: State = {
  home: null, trips: [], sessions: [], active: null,
  tags: ['physics', 'chemistry', 'biology', 'math', 'history', 'coding'],
  minutes: 30, pomodoro: DEFAULT_POMODORO, alerts: true, haptics: true, sent: {},
};

let state: State = EMPTY;
let ready = false;
let account = 'guest';
const listeners = new Set<() => void>();
const storageKey = (a: string) => `nomad:v1:${a}`;
const emit = () => listeners.forEach((l) => l());

async function read(a: string): Promise<State> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(a));
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch { return EMPTY; }
}
let writing: Promise<unknown> = Promise.resolve();
function persist() {
  const [k, v] = [storageKey(account), JSON.stringify(state)];
  writing = writing.then(() => AsyncStorage.setItem(k, v)).catch(() => {});
}

export const getState = () => state;
export function setState(patch: Partial<State>) { state = { ...state, ...patch }; persist(); emit(); }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** The selector must return a stored value (not a new object) so renders settle. */
export function useStore<T>(select: (s: State) => T): T { return useSyncExternalStore(subscribe, () => select(state), () => select(state)); }
export const useReady = () => useSyncExternalStore(subscribe, () => ready, () => ready);

const union = <T extends { id: string }>(a: T[], b: T[]) => { const ids = new Set(a.map((x) => x.id)); return [...a, ...b.filter((x) => !ids.has(x.id))]; };
export function mergeStates(base: State, extra: State): State {
  return {
    ...base,
    home: base.home ?? extra.home,
    trips: union(base.trips, extra.trips),
    sessions: union(base.sessions, extra.sessions).sort((a, b) => a.startedAt.localeCompare(b.startedAt)),
    active: base.active ?? extra.active,
    tags: [...new Set([...base.tags, ...extra.tags])],
    sent: { ...extra.sent, ...base.sent },
  };
}

/** Switch to a user's saved data. Anything done as a guest moves into the account on sign-in. */
export async function openAccount(id: string | null) {
  const next = id ?? 'guest';
  if (ready && next === account) return;
  await writing;
  let loaded = await read(next);
  if (id) {
    const guest = await read('guest');
    if (guest.home != null || guest.sessions.length) loaded = mergeStates(loaded, guest);
  }
  account = next;
  state = loaded;
  ready = true;
  persist();
  await writing;
  if (id) await AsyncStorage.removeItem(storageKey('guest'));
  emit();
}
export async function eraseLocal() {
  await writing;
  await AsyncStorage.removeItem(storageKey(account));
  state = EMPTY; persist(); emit();
}

// ------------------------------------------------------------------ derived
export function unlockedIds(s: Pick<State, 'home' | 'trips'>): Set<number> {
  const out = new Set<number>();
  if (s.home != null) out.add(s.home);
  for (const t of s.trips) if (t.arrivedAt) out.add(t.to);
  return out;
}

// ------------------------------------------------------------------ driving
export function startDrive(trip: { resume: string } | { from: number; to: number; route: Route }, minutes: number, tags: string[]) {
  const now = new Date();
  let trips = state.trips;
  let tripId: string;
  if ('resume' in trip) tripId = trip.resume;
  else {
    tripId = Crypto.randomUUID();
    const { path, seconds, meters, estimated } = trip.route;
    trips = [...trips, { id: tripId, from: trip.from, to: trip.to, path, seconds, meters, estimated, drivenS: 0, createdAt: now.toISOString(), arrivedAt: null }];
  }
  setState({ trips, minutes, active: { tripId, tags, phases: planPhases(minutes, state.pomodoro), clock: { startedAt: now.getTime(), pausedAt: null, pausedMs: 0 } } });
}

export function togglePause() {
  const a = state.active;
  if (!a) return;
  const now = Date.now();
  const clock = a.clock.pausedAt
    ? { ...a.clock, pausedAt: null, pausedMs: a.clock.pausedMs + now - a.clock.pausedAt }
    : { ...a.clock, pausedAt: now };
  setState({ active: { ...a, clock } });
}

export interface Outcome { trip: Trip; session: Session | null; arrived: boolean }
/** Close the drive. Under a minute of focus is discarded, matching the server's minimum. */
export function finishDrive(): Outcome | null {
  const a = state.active;
  const trip = a && state.trips.find((t) => t.id === a.tripId);
  if (!a || !trip) { if (a) setState({ active: null }); return null; }
  const now = Date.now();
  const total = totalSeconds(a.phases);
  const elapsed = Math.min(total, elapsedSeconds(a.clock, now));
  const focusS = Math.floor(tick(a.phases, elapsed).focused);
  if (focusS < 60) {
    // Drop a trip that never got moving, so it does not linger as "parked".
    setState({ active: null, trips: trip.drivenS === 0 ? state.trips.filter((t) => t.id !== trip.id) : state.trips });
    return { trip, session: null, arrived: false };
  }
  // If the timer ran out while the app was closed, the session ended then, not now.
  const naturalEnd = a.clock.startedAt + a.clock.pausedMs + total * 1000;
  const endedAt = Math.min(a.clock.pausedAt ?? now, naturalEnd);
  const drivenS = Math.min(trip.seconds, trip.drivenS + focusS);
  const arrived = drivenS >= trip.seconds;
  const next: Trip = { ...trip, drivenS, arrivedAt: trip.arrivedAt ?? (arrived ? new Date(endedAt).toISOString() : null) };
  const session: Session = {
    id: Crypto.randomUUID(), tripId: trip.id, tags: a.tags, focusS,
    startedAt: new Date(a.clock.startedAt).toISOString(), endedAt: new Date(endedAt).toISOString(),
    day: localDay(new Date(a.clock.startedAt)),
    meters: Math.round(positionAt(trip.path, drivenS).meters - positionAt(trip.path, trip.drivenS).meters),
  };
  setState({ active: null, sessions: [...state.sessions, session], trips: state.trips.map((t) => (t.id === trip.id ? next : t)) });
  return { trip: next, session, arrived: arrived && !trip.arrivedAt };
}
