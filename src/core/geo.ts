export type LngLat = [number, number];
const R = 6371008.8;
const rad = Math.PI / 180;
export const METERS_PER_MILE = 1609.344;
export const miles = (m: number) => m / METERS_PER_MILE;

export function haversine(a: LngLat, b: LngLat): number {
  const dLat = (b[1] - a[1]) * rad;
  const dLng = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function bearing(a: LngLat, b: LngLat): number {
  const dLng = (b[0] - a[0]) * rad;
  const y = Math.sin(dLng) * Math.cos(b[1] * rad);
  const x = Math.cos(a[1] * rad) * Math.sin(b[1] * rad) - Math.sin(a[1] * rad) * Math.cos(b[1] * rad) * Math.cos(dLng);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

export function compass(deg: number): string {
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8];
}

export type Bounds = [number, number, number, number]; // west, south, east, north
export function boundsOf(points: LngLat[], minSpan = 0.05): Bounds | undefined {
  if (!points.length) return undefined;
  let [w, s, e, n] = [180, 90, -180, -90];
  for (const [x, y] of points) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); }
  if (e - w < minSpan) { const c = (e + w) / 2; w = c - minSpan / 2; e = c + minSpan / 2; }
  if (n - s < minSpan) { const c = (n + s) / 2; s = c - minSpan / 2; n = c + minSpan / 2; }
  return [w, s, e, n];
}

/** Round "territory" around a city, sized by population. Drawn in gold once taken. */
export function territory([lng, lat]: LngLat, population: number): LngLat[] {
  const dLat = Math.min(9, 1.4 + Math.sqrt(population) / 120) / 111.32;
  const dLng = dLat / Math.cos(lat * rad);
  return Array.from({ length: 49 }, (_, i): LngLat => { const a = ((i % 48) / 48) * 2 * Math.PI; return [lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]; });
}
