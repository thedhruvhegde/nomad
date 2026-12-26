// Builds the bundled city list (GeoNames cities500, CC BY 4.0) and state outlines (US Census via us-atlas).
// vendor/us-cities.tsv: id, name, state, lat, lng, population for US places of 500 people or more.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { feature, mesh } from 'topojson-client';
const require = createRequire(import.meta.url);
const seen = new Set();
const cities = readFileSync('vendor/us-cities.tsv', 'utf8').trim().split('\n').map((l) => l.split('\t'))
  .map(([id, name, st, lat, lng, pop]) => [+id, name, st, +(+lat).toFixed(4), +(+lng).toFixed(4), +pop])
  .filter((c) => /^[A-Z]{2}$/.test(c[2]))
  .sort((a, b) => b[5] - a[5])
  .filter((c) => { const k = c[1] + c[2]; if (seen.has(k)) return false; seen.add(k); return true; });
writeFileSync('src/data/cities.json', JSON.stringify(cities));

const topo = require('us-atlas/states-10m.json');
const fc = feature(topo, topo.objects.states);
const r = (x) => (Array.isArray(x[0]) ? x.map(r) : [+x[0].toFixed(3), +x[1].toFixed(3)]);
writeFileSync('src/data/states.json', JSON.stringify({ type: 'FeatureCollection', features: fc.features.map((f) => ({ type: 'Feature', properties: {}, geometry: { type: f.geometry.type, coordinates: r(f.geometry.coordinates) } })) }));

// Light outline for profile cards: every border once, thinned, as SVG path data in (lng * cos 38, -lat).
const K = Math.cos((38 * Math.PI) / 180);
function thin(p, tol) {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p[p.length - 1]], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
  let far = 0, max = tol;
  for (let i = 1; i < p.length - 1; i++) { const d = len ? Math.abs((p[i][0] - a[0]) * dy - (p[i][1] - a[1]) * dx) / len : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]); if (d > max) { max = d; far = i; } }
  return far ? [...thin(p.slice(0, far + 1), tol).slice(0, -1), ...thin(p.slice(far), tol)] : [a, b];
}
const lines = mesh(topo, topo.objects.states).coordinates.map((l) => thin(l, 0.03)).filter((l) => l.length > 2 || Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1]) > 0.1);
const d = lines.map((l) => 'M' + l.map(([x, y]) => `${(x * K).toFixed(2)} ${(-y).toFixed(2)}`).join('L')).join('');
writeFileSync('src/data/outline.json', JSON.stringify({ k: K, d }));
console.log(cities.length, 'cities; outline', d.length, 'chars');
