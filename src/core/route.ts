import { haversine, type LngLat } from './geo';
import { estimateRoadMeters, estimateSeconds } from './reach';

/** [lng, lat, seconds since departure, meters since departure] */
export type PathPoint = [number, number, number, number];
export interface Route { path: PathPoint[]; seconds: number; meters: number; estimated: boolean }

export function decodePolyline(str: string, precision = 5): LngLat[] {
  const f = 10 ** precision;
  const out: LngLat[] = [];
  let i = 0, lat = 0, lng = 0;
  const next = () => {
    let shift = 0, result = 0, b: number;
    do { b = str.charCodeAt(i++) - 63; result |= (b & 31) << shift; shift += 5; } while (b >= 32);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (i < str.length) { lat += next(); lng += next(); out.push([lng / f, lat / f]); }
  return out;
}

/** Iterative Douglas-Peucker. Each kept vertex keeps its own time and distance, so speeds stay true. */
export function simplify(path: PathPoint[], toleranceMeters: number): PathPoint[] {
  if (path.length < 3) return path;
  const kx = 111320 * Math.cos((path[0][1] * Math.PI) / 180), ky = 110540;
  const keep = new Uint8Array(path.length);
  keep[0] = keep[path.length - 1] = 1;
  const stack: [number, number][] = [[0, path.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const ax = path[a][0] * kx, ay = path[a][1] * ky;
    const dx = path[b][0] * kx - ax, dy = path[b][1] * ky - ay;
    const len2 = dx * dx + dy * dy;
    let far = -1, max = toleranceMeters;
    for (let i = a + 1; i < b; i++) {
      const px = path[i][0] * kx - ax, py = path[i][1] * ky - ay;
      const t = len2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / len2)) : 0;
      const d = Math.hypot(px - t * dx, py - t * dy);
      if (d > max) { max = d; far = i; }
    }
    if (far > 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return path.filter((_, i) => keep[i]);
}

interface OsrmRoute { geometry: string; duration: number; distance: number; legs: { annotation?: { duration: number[]; distance: number[] } }[] }

/** Turn an OSRM response into a time-indexed path using its per-segment speeds. */
export function fromOsrm(r: OsrmRoute): Route {
  const pts = decodePolyline(r.geometry);
  if (pts.length < 2) throw new Error('empty route');
  const dur = r.legs.flatMap((l) => l.annotation?.duration ?? []);
  const dist = r.legs.flatMap((l) => l.annotation?.distance ?? []);
  const annotated = dur.length === pts.length - 1 && dist.length === dur.length;
  let t = 0, d = 0;
  const raw: PathPoint[] = [[pts[0][0], pts[0][1], 0, 0]];
  for (let i = 1; i < pts.length; i++) {
    const seg = annotated ? dist[i - 1] : haversine(pts[i - 1], pts[i]);
    d += seg;
    t += annotated ? dur[i - 1] : seg;
    raw.push([pts[i][0], pts[i][1], t, d]);
  }
  // Annotations omit turn delays; scale so the totals match what the router reported.
  const st = t ? r.duration / t : 0, sd = d ? r.distance / d : 0;
  const path = simplify(raw.map(([x, y, a, b]): PathPoint => [x, y, a * st, b * sd]), Math.min(120, 15 + r.distance / 4000))
    .map(([x, y, a, b]): PathPoint => [+x.toFixed(5), +y.toFixed(5), Math.round(a), Math.round(b)]);
  return { path, seconds: Math.round(r.duration), meters: Math.round(r.distance), estimated: false };
}

/** Offline fallback: a straight line with a modelled drive time. Labelled as an estimate in the UI. */
export function estimateRoute(a: LngLat, b: LngLat): Route {
  const straight = haversine(a, b);
  const seconds = Math.max(60, Math.round(estimateSeconds(straight)));
  const meters = Math.round(estimateRoadMeters(straight));
  const n = 24;
  const path = Array.from({ length: n + 1 }, (_, i): PathPoint => {
    const f = i / n;
    return [+(a[0] + (b[0] - a[0]) * f).toFixed(5), +(a[1] + (b[1] - a[1]) * f).toFixed(5), Math.round(seconds * f), Math.round(meters * f)];
  });
  return { path, seconds, meters, estimated: true };
}

/** Where the car is after driving for `seconds` (binary search, then interpolate). */
export function positionAt(path: PathPoint[], seconds: number): { at: LngLat; meters: number; index: number } {
  const last = path.length - 1;
  if (seconds <= 0) return { at: [path[0][0], path[0][1]], meters: 0, index: 0 };
  if (seconds >= path[last][2]) return { at: [path[last][0], path[last][1]], meters: path[last][3], index: last };
  let lo = 0, hi = last;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (path[mid][2] <= seconds) lo = mid; else hi = mid; }
  const a = path[lo], b = path[hi];
  const f = (seconds - a[2]) / (b[2] - a[2] || 1);
  return { at: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], meters: a[3] + (b[3] - a[3]) * f, index: lo };
}

/** Split a path at the car: the part already driven and the part still ahead. */
export function splitAt(path: PathPoint[], seconds: number): { driven: LngLat[]; ahead: LngLat[]; at: LngLat; meters: number } {
  const p = positionAt(path, seconds);
  const xy = path.map(([x, y]): LngLat => [x, y]);
  return { driven: [...xy.slice(0, p.index + 1), p.at], ahead: [p.at, ...xy.slice(p.index + 1)], at: p.at, meters: p.meters };
}
