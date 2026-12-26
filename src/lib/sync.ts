import type { PathPoint } from '../core/route';
import { getState, setState, type Session, type State, type Trip } from './store';
import { supabase } from './supabase';

/** The server will never accept these, so retrying would jam the queue. */
const PERMANENT = /overlap|bad_time|day_full|check constraint|start_city_locked|unknown_trip|invalid input/;

async function pages<T>(table: string, order: string): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await supabase!.from(table).select('*').order(order).order('id').range(out.length, out.length + 499);
    if (error) throw error;
    out.push(...(data as T[]));
    if (data.length < 500) return out;
  }
}

/** Bring down anything this device has not seen (new phone, reinstall, second device). */
async function pull(uid: string) {
  const { data: profile, error } = await supabase!.from('profiles').select('home_city').eq('id', uid).single();
  if (error) throw error;
  type T = { id: string; from_city: number; to_city: number; path: PathPoint[]; duration_s: number; distance_m: number; driven_s: number; created_at: string; arrived_at: string | null };
  type S = { id: string; trip_id: string | null; started_at: string; ended_at: string; local_day: string; focus_s: number; meters: number; tags: string[] };
  const [trips, sessions] = await Promise.all([pages<T>('trips', 'created_at'), pages<S>('sessions', 'started_at')]);
  const s = getState();
  const local = new Map(s.trips.map((t) => [t.id, t]));
  const sent: State['sent'] = { ...s.sent };
  for (const t of trips) {
    sent[t.id] = 'ok';
    const mine = local.get(t.id);
    local.set(t.id, {
      id: t.id, from: t.from_city, to: t.to_city, path: t.path, seconds: t.duration_s, meters: t.distance_m, estimated: mine?.estimated ?? false,
      drivenS: Math.max(t.driven_s, mine?.drivenS ?? 0), createdAt: t.created_at, arrivedAt: t.arrived_at ?? mine?.arrivedAt ?? null,
    } satisfies Trip);
  }
  const have = new Map(s.sessions.map((x) => [x.id, x]));
  for (const x of sessions) {
    sent[x.id] = 'ok';
    if (!have.has(x.id)) have.set(x.id, { id: x.id, tripId: x.trip_id, startedAt: new Date(x.started_at).toISOString(), endedAt: new Date(x.ended_at).toISOString(), day: x.local_day, focusS: x.focus_s, meters: x.meters, tags: x.tags });
  }
  setState({
    home: profile.home_city ?? s.home, sent,
    trips: [...local.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    sessions: [...have.values()].sort((a, b) => a.startedAt.localeCompare(b.startedAt)),
  });
}

async function push() {
  const { home, trips, sessions } = getState();
  if (home != null) { const { error } = await supabase!.rpc('set_home', { p_city: home }); if (error) throw error; }
  const send = async (id: string, fn: string, args: object) => {
    const { error } = await supabase!.rpc(fn, args);
    if (error && !PERMANENT.test(error.message)) throw error;
    setState({ sent: { ...getState().sent, [id]: error ? 'refused' : 'ok' } });
  };
  // Replay in the order things happened: a trip can only start from a city already reached.
  const queue: { at: string; run: () => Promise<void> }[] = [
    ...trips.filter((t) => t.drivenS > 0 && !getState().sent[t.id]).map((t: Trip) => ({ at: t.createdAt, run: () => send(t.id, 'create_trip', { p_id: t.id, p_from: t.from, p_to: t.to, p_duration_s: t.seconds, p_distance_m: t.meters, p_path: t.path, p_created_at: t.createdAt }) })),
    ...sessions.filter((x) => !getState().sent[x.id]).map((x: Session) => ({ at: x.endedAt, run: () => send(x.id, 'record_session', {
      p_id: x.id, p_trip: x.tripId && getState().sent[x.tripId] === 'ok' ? x.tripId : null, p_started_at: x.startedAt, p_ended_at: x.endedAt, p_local_day: x.day, p_focus_s: x.focusS, p_meters: x.meters, p_tags: x.tags }) })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  for (const q of queue) await q.run();
}

let running: Promise<boolean> | null = null;
let again = false;
/** Safe to call any time. Returns false when offline or signed out; the queue simply waits. */
export function sync(): Promise<boolean> {
  if (running) { again = true; return running; }
  running = (async () => {
    try {
      const uid = (await supabase?.auth.getSession())?.data.session?.user.id;
      if (!uid) return false;
      do { again = false; await pull(uid); await push(); } while (again);
      return true;
    } catch { return false; } finally { running = null; }
  })();
  return running;
}
export const pendingCount = (s: State) => s.sessions.filter((x) => !s.sent[x.id]).length;
