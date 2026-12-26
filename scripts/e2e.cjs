// Drives the web build end to end at iPhone size with a fast-forwarded clock and a mocked Supabase.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.resolve(__dirname, '../dist/web'), out = process.argv[2] ?? path.resolve(__dirname, '../dist/shots');
fs.mkdirSync(out, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf' };
const server = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html');
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const U = (n) => `00000000-0000-4000-8000-00000000000${n}`;
let dump = async () => {};
(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: Number(process.env.SCALE ?? 2), isMobile: true, hasTouch: true, ignoreHTTPSErrors: true });
  const page = await ctx.newPage(); page.setDefaultTimeout(process.env.LIVE ? 20000 : 8000);
  const errors = [], calls = [];
  page.on('pageerror', (e) => !/wake lock/.test(e.message) && errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && process.env.DEBUG && console.log('console:', m.text().slice(0, 300)));
  dump = async () => { console.log('page errors:', errors); await page.screenshot({ path: `${out}/failure.png` }); };
  const live = process.env.LIVE === '1';
  if (!live) await ctx.route(/openfreemap|project-osrm/, (r) => r.abort());
  const user = { id: U(1), aud: 'authenticated', role: 'authenticated', email: 'a@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-12-01T00:00:00Z' };
  let username = null;
  await ctx.route('https://test.supabase.co/**', async (r) => {
    const u = new URL(r.request().url()), name = u.pathname.split('/').pop();
    const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    const ok = (b) => r.fulfill({ status: 200, headers: h, contentType: 'application/json', body: JSON.stringify(b) });
    if (r.request().method() === 'OPTIONS') return ok({});
    const body = r.request().postDataJSON?.() ?? {};
    calls.push([name, body]);
    const days = [3000, 5400, 0, 7200, 1500, 0, 0];
    switch (name) {
      case 'signup': { const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'); return ok({ access_token: `${b({ alg: 'HS256' })}.${b({ sub: U(1), exp: 4e9 })}.x`, token_type: 'bearer', expires_in: 1e6, expires_at: 4e9, refresh_token: 'r', user }); }
      case 'profiles': return ok({ username, bio: '', home_city: null });
      case 'save_profile': username = body.p_username; return ok(null);
      case 'trips': case 'sessions': case 'my_blocks': return ok([]);
      case 'leaderboard': return ok([{ id: U(2), username: 'maya_k', focus_s: 17100, meters: 251000, days }, { id: U(1), username, focus_s: 3300, meters: 37000, days: [0, 0, 0, 0, 0, 3300, 0] }, { id: U(3), username: 'tomas', focus_s: 1800, meters: 21000, days: [0, 1800, 0, 0, 0, 0, 0] }]);
      case 'my_friends': return ok([{ id: U(4), username: 'priya_reads', bio: '', relation: 'received' }, { id: U(2), username: 'maya_k', bio: '', relation: 'friends' }, { id: U(3), username: 'tomas', bio: '', relation: 'friends' }]);
      case 'get_profile': {
        const sessions = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const start = Date.parse('2026-02-01T18:00:00Z');
        for (let i = 0; i < 329; i++) if (rnd() > 0.35) { const d = new Date(start + i * 864e5); sessions.push({ startedAt: d.toISOString(), day: d.toISOString().slice(0, 10), focusS: 900 + Math.floor(rnd() * 8000), meters: 20000, tags: [['physics', 'chemistry'], ['biology'], ['organic chem', 'math', 'physics'], ['history'], ['coding'], ['spanish'], ['stats']][Math.floor(rnd() ** 2 * 7)] }); }
        const cs = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../src/data/cities.json'))); const c = (n, s) => cs.find((x) => x[1] === n && x[2] === s);
        const hop = [c('Chicago', 'IL'), c('Gary', 'IN'), c('South Bend', 'IN'), c('Fort Wayne', 'IN'), c('Indianapolis', 'IN'), c('Milwaukee', 'WI'), c('Madison', 'WI')];
        const link = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6]];
        return ok({ id: U(2), username: 'maya_k', bio: 'MCAT in April. Driving to Denver.', relation: 'friends', friends: 12, home: hop[0][0], sessions, trips: link.map(([a, b], i) => ({ id: `t${i}`, from: hop[a][0], to: hop[b][0], path: [[hop[a][4], hop[a][3], 0, 0], [hop[b][4], hop[b][3], 1, 1]] })) });
      }
      default: return ok(null);
    }
  });
  await page.clock.install({ time: new Date('2026-12-26T15:00:00') });
  const shot = async (n, full) => { await page.clock.fastForward(1500); await page.waitForTimeout(live ? 2500 : 400); await page.screenshot({ path: `${out}/${n}.png` }); };
  const tap = (n, role = 'button') => page.getByRole(role, { name: n }).filter({ visible: true }).last().click();
  // The page scrolls inside React Native's ScrollView, not the document.
  const scroll = (y) => page.evaluate((y) => { for (const e of document.querySelectorAll('div')) if (e.scrollHeight > e.clientHeight + 40 && getComputedStyle(e).overflowY === 'auto' && e.offsetParent && e.clientHeight > 300) e.scrollTop = y; }, y);

  await page.goto(base); await page.getByText('Study your way across the map').waitFor(); await shot('01-welcome');
  await page.getByText('I have an account').click(); await page.getByRole('heading', { name: 'Sign in' }).waitFor(); await tap('Close');
  await page.getByLabel('Or type your city').fill('canton, mi'); await tap('Canton, MI'); await shot('02-home');
  await tap('Start in Canton'); await page.getByText('Where to?').waitFor(); await shot('03-plan');
  await tap('See every city in range'); await page.getByText(/cities within 30m of Canton/).waitFor(); await shot('03b-cities');
  await page.getByLabel('Search any US city').last().fill('denver'); await page.getByRole('button', { name: 'Denver, CO' }).waitFor(); await tap('Back to map');
  await tap(/^Ann Arbor, MI/); await page.getByText(/You arrive this session/).waitFor();
  await tap('+ New'); await page.getByLabel('New subject').fill('Organic Chem'); await page.keyboard.press('Enter'); await tap('physics'); await tap('45m');
  await page.getByText('23m each').waitFor(); await shot('04-plan-picked');
  await tap('Drive to Ann Arbor'); await page.getByRole('timer').waitFor();
  await page.clock.fastForward(10 * 60_000); await shot('05-driving');
  assert.match(await page.getByRole('timer').innerText(), /^14:5\d$/);
  await tap('Pause'); await page.clock.fastForward(5 * 60_000); assert.match(await page.getByRole('timer').innerText(), /^14:5\d$/); await tap('Resume');
  await page.clock.fastForward(16 * 60_000); await shot('06-rest'); await page.getByText('Rest stop', { exact: true }).waitFor();
  await page.reload(); await page.getByRole('timer').waitFor(); // killed and reopened mid-drive
  await page.clock.fastForward(30 * 60_000); await page.getByText('City taken.').waitFor(); await shot('07-arrival');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('nomad:v1:guest')));
  assert.equal(saved.sessions[0].focusS, 2700); assert.ok(saved.trips[0].arrivedAt); assert.deepEqual(saved.sessions[0].tags, ['organic chem', 'physics']);
  const wall = (Date.parse(saved.sessions[0].endedAt) - Date.parse(saved.sessions[0].startedAt)) / 60000; assert.ok(wall > 54.5 && wall < 55.5, `wall ${wall}`);
  await tap('Done'); await page.getByRole('button', { name: 'From Ann Arbor' }).waitFor(); // the new city is the next start
  await tap('Map', 'tab'); await page.getByText('2 cities').waitFor(); await shot('08-map'); await tap('USA'); await shot('08b-usa');
  await tap('Profile', 'tab'); await shot('09-profile'); await tap(/card, map side/); await page.clock.runFor(1500); await shot('09b-back');
  await tap('Ranks', 'tab'); await page.getByText('Race your friends').locator('..').getByRole('button').click();
  await page.getByLabel('Email').fill('a@example.com'); await page.getByLabel(/^Password/).fill('longenough'); await shot('10-sign-up'); await tap('Make account');
  await page.getByRole('heading', { name: 'Pick a username' }).waitFor(); await page.getByRole('textbox', { name: 'Username' }).fill('Road Scholar'); await tap('Save username');
  await page.clock.fastForward(2000); await page.getByText('maya_k').first().waitFor(); await shot('11-ranks');
  const order = calls.map((c) => c[0]).filter((n) => ['set_home', 'create_trip', 'record_session'].includes(n));
  assert.deepEqual([...new Set(order)], ['set_home', 'create_trip', 'record_session']); // guest drives moved into the account, in order
  assert.equal(calls.filter((c) => c[0] === 'record_session').length, 1);
  assert.equal(username, 'roadscholar');
  await page.getByRole('button', { name: /Number 1, maya_k/ }).click(); await page.getByText('MCAT in April').waitFor(); await shot('12-friend');
  await scroll(560); await shot('13-friend-lower'); await scroll(1300); await shot('14-friend-map');
  await tap('Close'); await page.clock.fastForward(1500); await tap('Profile', 'tab'); await tap('Settings'); await page.getByText('Vibration').waitFor(); await shot('15-settings');
  for (const [name, key] of [['Vibration', 'haptics'], ['Notifications', 'alerts'], ['Pomodoro breaks', null]]) {
    await page.getByRole('switch', { name }).click(); await page.waitForTimeout(150);
    const s = await page.evaluate((id) => JSON.parse(localStorage.getItem('nomad:v1:' + id)), U(1)); assert.equal(key ? s[key] : s.pomodoro.enabled, false, name);
  }
  await scroll(900); await shot('15b-settings');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth); assert.ok(wide <= 393, `overflow ${wide}`);
  await page.setViewportSize({ width: 360, height: 640 }); await shot('16-small');
  assert.deepEqual(errors, []);
  console.log('e2e passed');
  await browser.close(); server.close();
})().catch(async (e) => { console.error(e.message, e.stack.match(/e2e.cjs:\d+/)?.[0]); await dump().catch(() => {}); process.exit(1); });
