import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CITIES, citiesWithin, nearestCity, searchCities } from '../src/core/cities';
import { haversine, type LngLat } from '../src/core/geo';
import { elapsedSeconds, planPhases, tick, totalSeconds, clockText, DEFAULT_POMODORO as P } from '../src/core/pomodoro';
import { estimateSeconds, reachable, suggest } from '../src/core/reach';
import { decodePolyline, estimateRoute, fromOsrm, positionAt, simplify, splitAt, type PathPoint } from '../src/core/route';
import { addDays, byTag, contributionGrid, slices, splitTags, streaks, weekStart, weekTotals } from '../src/core/stats';

const find = (n: string, s: string) => CITIES.find((c) => c.name === n && c.state === s)!;
const canton = find('Canton', 'MI');

test('GPS in Canton finds Canton', () => assert.equal(nearestCity([-83.48, 42.31])!.city.id, canton.id));
test('grid index agrees with brute force', () => {
  for (const [at, r] of [[canton.at, 60_000], [[-149.9, 61.2], 300_000], [[-104.99, 39.74], 150_000]] as [LngLat, number][])
    assert.equal(citiesWithin(at, r).length, CITIES.filter((c) => haversine(at, c.at) <= r).length);
});
test('search ranks by size and accepts a state', () => {
  assert.equal(searchCities('ann arb')[0].name, 'Ann Arbor');
  assert.equal(searchCities('canton,mi')[0].id, canton.id);
  assert.equal(searchCities('st louis')[0].name.includes('Louis'), true);
});
test('30 minutes from Canton reaches Ann Arbor and Dearborn, not Lansing', () => {
  const names = reachable(canton, 1800).map((r) => `${r.city.name} ${r.city.state}`);
  assert.ok(names.includes('Ann Arbor MI') && names.includes('Dearborn MI'));
  assert.ok(!names.includes('Lansing MI') && !names.includes('Canton MI'));
});
test('drive estimate grows with distance', () => { for (let d = 1000; d < 9e5; d *= 1.3) assert.ok(estimateSeconds(d * 1.3) > estimateSeconds(d)); });
test('suggestions are unique and spread out', () => {
  const all = reachable(canton, 1800);
  const s = suggest(all, 1800, new Set(), 8);
  assert.equal(new Set(s.map((r) => r.city.id)).size, 8);
  assert.ok(new Set(s.map((r) => Math.floor(r.bearing / 90))).size >= 3);
  const ann = find('Ann Arbor', 'MI').id;
  assert.ok(s.some((r) => r.city.id === ann));
  assert.ok(!suggest(all, 1800, new Set([ann]), 8).some((r) => r.city.id === ann));
});
test('polyline decodes the reference example', () =>
  assert.deepEqual(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@'), [[-120.2, 38.5], [-120.95, 40.7], [-126.453, 43.252]]));
test('OSRM route keeps totals, and speed varies by segment', () => {
  const r = fromOsrm({ geometry: '_p~iF~ps|U_ulLnnqC_mqNvxq`@', duration: 400, distance: 1000, legs: [{ annotation: { duration: [100, 200], distance: [800, 200] } }] });
  assert.deepEqual([r.seconds, r.meters], [400, 1000]);
  assert.equal(r.path.at(-1)![2], 400);
  assert.equal(Math.round(positionAt(r.path, 133).meters), 800);
});
test('position is monotonic and clamped; split rejoins at the car', () => {
  const r = estimateRoute(canton.at, find('Ann Arbor', 'MI').at);
  let prev = -1;
  for (let t = -10; t < r.seconds + 50; t += 7) { const m = positionAt(r.path, t).meters; assert.ok(m >= prev); prev = m; }
  assert.equal(prev, r.meters);
  const s = splitAt(r.path, 500);
  assert.deepEqual(s.driven.at(-1), s.ahead[0]);
});
test('simplify drops collinear points and keeps corners', () => {
  const p: PathPoint[] = [[0, 0, 0, 0], [0.1, 0, 1, 1], [0.2, 0, 2, 2], [0.2, 0.2, 3, 3]];
  assert.deepEqual(simplify(p, 20).map((x) => x[2]), [0, 2, 3]);
});
test('pomodoro plan adds up and never ends on a break', () => {
  for (let m = 5; m <= 240; m += 5) {
    const ph = planPhases(m, P);
    assert.equal(ph.filter((p) => p.kind === 'focus').reduce((s, p) => s + p.seconds, 0), m * 60);
    assert.equal(ph.at(-1)!.kind, 'focus');
  }
  assert.deepEqual(planPhases(125, P).filter((p) => p.kind === 'rest').map((p) => p.seconds), [300, 300, 300, 900]);
});
test('timer counts focus only, and pauses freeze it', () => {
  const ph = planPhases(50, P);
  assert.equal(tick(ph, 1500 + 100).focused, 1500);
  assert.equal(tick(ph, 1500 + 100).phase.kind, 'rest');
  assert.equal(tick(ph, 1500 + 300 + 60).focused, 1560);
  assert.ok(tick(ph, totalSeconds(ph)).done);
  assert.equal(elapsedSeconds({ startedAt: 0, pausedAt: 60_000, pausedMs: 10_000 }, 9e9), 50);
  assert.equal(clockText(3661), '1:01:01');
});
test('tag split conserves every second', () => {
  assert.deepEqual(splitTags(3601, ['a', 'b', 'c']).map((x) => x[1]), [1201, 1200, 1200]);
  const t = byTag([{ startedAt: '', day: '', focusS: 3600, meters: 0, tags: ['physics', 'chem', 'bio'] }, { startedAt: '', day: '', focusS: 1800, meters: 0, tags: ['physics'] }]);
  assert.deepEqual(t[0], ['physics', 3000]);
  assert.equal(slices(Array.from({ length: 9 }, (_, i) => [`${i}`, 10])).reduce((s, [, n]) => s + n, 0), 90);
});
test('streaks, weeks and grid', () => {
  assert.deepEqual(streaks({ '2026-12-24': 1, '2026-12-25': 1, '2026-12-20': 1 }, '2026-12-26'), { current: 2, best: 2 });
  assert.equal(streaks({ '2026-12-24': 1 }, '2026-12-26').current, 0);
  assert.equal(addDays('2026-03-08', 1), '2026-03-09');
  assert.equal(weekStart('2026-12-27'), '2026-12-21');
  const g = contributionGrid({ '2026-12-26': 7200 }, '2026-12-26');
  assert.equal(g.length, 53);
  assert.deepEqual(g[52][5], { day: '2026-12-26', seconds: 7200, level: 4, future: false });
  assert.equal(g[52][6].future, true);
  assert.equal(weekTotals({ '2026-12-20': 5, '2026-12-21': 7 }, '2026-12-26').lastWeek, 5);
});
