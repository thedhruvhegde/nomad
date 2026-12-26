import type { City } from '../core/cities';
import { estimateRoute, fromOsrm, type Route } from '../core/route';
import { supabase } from './supabase';

const cache = new Map<string, Route>();
const PUBLIC_OSRM = 'https://router.project-osrm.org';

async function fetchRoute(a: City, b: City): Promise<Route> {
  const pair = [a.at, b.at].map((p) => p.map((n) => n.toFixed(4)).join(',')).join(';');
  if (supabase) {
    // Our edge function caches every city pair, so the shared routing server sees each one once.
    const { data, error } = await supabase.functions.invoke('route', { body: { pair } });
    if (!error && data?.geometry) return fromOsrm(data);
  }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(`${PUBLIC_OSRM}/route/v1/driving/${pair}?overview=full&geometries=polyline&annotations=duration,distance`, { signal: ctl.signal });
    const j = await r.json();
    if (!j.routes?.[0]) throw new Error(j.code ?? 'no route');
    return fromOsrm(j.routes[0]);
  } finally { clearTimeout(timer); }
}

/** Real roads when online; a clearly labelled estimate when not. Never blocks a study session. */
export async function getRoute(a: City, b: City): Promise<Route> {
  const key = `${a.id}:${b.id}`;
  const hit = cache.get(key);
  if (hit) return hit;
  try {
    const route = await fetchRoute(a, b);
    cache.set(key, route);
    return route;
  } catch { return estimateRoute(a.at, b.at); }
}
