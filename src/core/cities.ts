import raw from '../data/cities.json';
import { haversine, type LngLat } from './geo';

export interface City { id: number; name: string; state: string; at: LngLat; pop: number }

export const CITIES: City[] = (raw as unknown as [number, string, string, number, number, number][]).map(
  ([id, name, state, lat, lng, pop]) => ({ id, name, state, at: [lng, lat], pop }),
);
const byId = new Map(CITIES.map((c) => [c.id, c]));
export const cityById = (id: number | null | undefined) => (id == null ? undefined : byId.get(id));
export const cityLabel = (c: City) => `${c.name}, ${c.state}`;

/** One-degree grid index: radius queries touch only nearby cells instead of every city. */
const grid = new Map<string, City[]>();
for (const c of CITIES) {
  const k = `${Math.floor(c.at[0])}:${Math.floor(c.at[1])}`;
  const cell = grid.get(k);
  if (cell) cell.push(c); else grid.set(k, [c]);
}

export function citiesWithin(at: LngLat, meters: number): { city: City; meters: number }[] {
  const dLat = meters / 111320;
  // Longitude degrees shrink toward the poles, so widen by the latitude furthest from the equator.
  const dLng = dLat / Math.max(0.05, Math.cos((Math.min(89, Math.abs(at[1]) + dLat) * Math.PI) / 180));
  const out: { city: City; meters: number }[] = [];
  for (let x = Math.floor(at[0] - dLng); x <= Math.floor(at[0] + dLng); x++)
    for (let y = Math.floor(at[1] - dLat); y <= Math.floor(at[1] + dLat); y++)
      for (const city of grid.get(`${x}:${y}`) ?? []) {
        const d = haversine(at, city.at);
        if (d <= meters) out.push({ city, meters: d });
      }
  return out;
}

export function nearestCity(at: LngLat): { city: City; meters: number } | undefined {
  for (let r = 25_000; r <= 800_000; r *= 2) {
    const hits = citiesWithin(at, r);
    if (hits.length) return hits.reduce((a, b) => (b.meters < a.meters ? b : a));
  }
  return undefined;
}

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.']/g, '');
const folded = CITIES.map((c) => fold(`${c.name}, ${c.state}`));

/** CITIES is sorted by population, so the first hits are the ones people usually mean. */
export function searchCities(query: string, limit = 12): City[] {
  const q = fold(query.trim()).replace(/\s*,\s*/, ', ');
  if (q.length < 2) return [];
  const starts: City[] = [];
  const contains: City[] = [];
  for (let i = 0; i < CITIES.length && starts.length < limit; i++) {
    const at = folded[i].indexOf(q);
    if (at === 0) starts.push(CITIES[i]);
    else if (at > 0 && contains.length < limit) contains.push(CITIES[i]);
  }
  return [...starts, ...contains].slice(0, limit);
}
