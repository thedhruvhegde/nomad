import { citiesWithin, type City } from './cities';
import { bearing, METERS_PER_MILE } from './geo';

/** Roads are longer than straight lines. 1.28 is a typical US detour ratio. */
const DETOUR = 1.28;
/** Short drives are city streets; longer ones spend most of their time on highways. */
const cruiseMph = (roadMiles: number) => 32 + 30 * (1 - Math.exp(-roadMiles / 35));

export function estimateSeconds(straightMeters: number): number {
  const mi = (straightMeters / METERS_PER_MILE) * DETOUR;
  return (mi / cruiseMph(mi)) * 3600;
}
export const estimateRoadMeters = (straightMeters: number) => straightMeters * DETOUR;

export interface Reachable { city: City; seconds: number; meters: number; bearing: number }

/** Every city whose estimated drive fits in the study time. */
export function reachable(from: City, budgetSeconds: number): Reachable[] {
  // estimateSeconds is monotonic, so bisect it for the search radius.
  let lo = 0, hi = 1_200_000;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (estimateSeconds(mid) <= budgetSeconds) lo = mid; else hi = mid; }
  return citiesWithin(from.at, lo)
    .filter((h) => h.city.id !== from.id && h.meters > 1500)
    .map((h) => ({ city: h.city, seconds: estimateSeconds(h.meters), meters: estimateRoadMeters(h.meters), bearing: bearing(from.at, h.city.at) }))
    .sort((a, b) => b.seconds - a.seconds);
}

/**
 * Pick a varied shortlist (maximal marginal relevance): favor known places that use
 * the whole session and are still locked, and penalize ones in a direction already covered.
 */
export function suggest(all: Reachable[], budgetSeconds: number, unlocked: Set<number>, n = 8): Reachable[] {
  const base = (r: Reachable) =>
    0.6 * (Math.log10(Math.max(r.city.pop, 1000)) - 3) + 0.5 * (r.seconds / budgetSeconds) - (unlocked.has(r.city.id) ? 1.5 : 0);
  const pool = all.map((r) => ({ r, s: base(r) }));
  const picked: Reachable[] = [];
  while (picked.length < n && pool.length) {
    let best = 0, bestScore = -Infinity;
    pool.forEach(({ r, s }, i) => {
      let overlap = 0;
      for (const p of picked) {
        const diff = Math.abs(((r.bearing - p.bearing + 540) % 360) - 180);
        const range = Math.abs(r.seconds - p.seconds) / budgetSeconds;
        overlap = Math.max(overlap, (1 - Math.min(1, diff / 60)) * (1 - Math.min(1, range)));
      }
      const score = s - 0.8 * overlap;
      if (score > bestScore) { bestScore = score; best = i; }
    });
    picked.push(pool.splice(best, 1)[0].r);
  }
  return picked;
}
