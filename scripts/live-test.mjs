// Checks a real Supabase project with two throwaway accounts, then deletes them.
// Email sign-in is off in production. With SUPABASE_PROJECT_REF set, this turns it on for the run and off again after.
// Usage: EXPO_PUBLIC_SUPABASE_URL=... EXPO_PUBLIC_SUPABASE_ANON_KEY=... npm run test:live
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const url = process.env.EXPO_PUBLIC_SUPABASE_URL, key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const client = () => createClient(url, key, { auth: { persistSession: false } });
const run = randomUUID().slice(0, 8), password = randomUUID();
const ok = (r) => { if (r.error) throw new Error(r.error.message ?? String(r.error)); return r.data; };
const fails = async (p, re, what) => { const { error } = await p; assert.ok(error, `${what}: should be refused`); assert.match(error.message, re, what); };
const ref = process.env.SUPABASE_PROJECT_REF;
const email = async (on) => {
  if (!ref) return;
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/config/auth`, { method: 'PATCH', headers: { Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN ?? 'sbp_proxy'}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ external_email_enabled: on }) });
  if (!r.ok) throw new Error(`auth config: ${r.status}`);
  if (on) await new Promise((f) => setTimeout(f, 5000));
};
await email(true);
const users = [];
const step = async (name, fn) => { await fn(); console.log('ok', name); };
try {
  const anon = client();
  let A, B;
  await step('sign up signs you in and makes a profile', async () => {
    for (const n of ['a', 'b']) {
      const c = client();
      const d = ok(await c.auth.signUp({ email: `nomad-test-${run}-${n}@example.com`, password }));
      assert.ok(d.session, 'email confirmation is still on');
      users.push({ c, id: d.user.id, name: `t_${n}_${run}` });
    }
    [A, B] = users;
  });
  await step('sign in, wrong password refused', async () => {
    ok(await client().auth.signInWithPassword({ email: `nomad-test-${run}-a@example.com`, password }));
    await fails(client().auth.signInWithPassword({ email: `nomad-test-${run}-a@example.com`, password: 'wrong-password' }), /invalid login/i, 'wrong password');
  });
  await step('usernames', async () => {
    for (const u of users) ok(await u.c.rpc('save_profile', { p_username: u.name, p_bio: 'hi' }));
    await fails(B.c.rpc('save_profile', { p_username: A.name, p_bio: '' }), /username_taken/, 'taken name');
  });
  const trip = randomUUID(), sess = randomUUID(), end = new Date(Date.now() - 60e3), start = new Date(end - 1800e3), day = start.toISOString().slice(0, 10);
  const rec = { p_id: sess, p_trip: trip, p_started_at: start.toISOString(), p_ended_at: end.toISOString(), p_local_day: day, p_focus_s: 1800, p_meters: 28000, p_tags: ['Physics', 'math'] };
  await step('drive, arrive, retry safely, refuse overlap', async () => {
    ok(await A.c.rpc('set_home', { p_city: 1 }));
    const t = { p_from: 1, p_to: 2, p_duration_s: 1600, p_distance_m: 28000, p_path: [[-83.5, 42.3, 0], [-83.7, 42.3, 1600]], p_created_at: start.toISOString() };
    await fails(A.c.rpc('create_trip', { ...t, p_id: randomUUID(), p_from: 9 }), /start_city_locked/, 'locked start');
    ok(await A.c.rpc('create_trip', { ...t, p_id: trip }));
    ok(await A.c.rpc('record_session', rec)); ok(await A.c.rpc('record_session', rec));
    const [row] = ok(await A.c.from('trips').select('*')); assert.ok(row.arrived_at); assert.equal(row.driven_s, 1600);
    assert.equal(ok(await A.c.from('sessions').select('*')).length, 1);
    await fails(A.c.rpc('record_session', { ...rec, p_id: randomUUID() }), /overlap/, 'overlap');
  });
  await step('strangers and signed-out visitors see nothing private', async () => {
    assert.equal(ok(await B.c.from('sessions').select('*')).length, 0);
    assert.equal(ok(await B.c.from('trips').select('*')).length, 0);
    for (const t of ['profiles', 'trips', 'sessions', 'friendships', 'reports', 'route_cache']) await fails(anon.from(t).select('*'), /permission denied/, `anon ${t}`);
    await fails(anon.rpc('leaderboard', { p_from: day }), /permission denied/, 'anon leaderboard');
    await fails(A.c.from('sessions').insert({ id: randomUUID() }), /permission denied/, 'direct insert');
    const p = ok(await B.c.rpc('get_profile', { p_user: A.id })); assert.ok(!p?.sessions?.length && !p?.trips?.length, 'stranger profile leaks');
  });
  await step('search, request, accept, leaderboard, profile', async () => {
    const [hit] = ok(await B.c.rpc('search_users', { p_query: A.name })); assert.equal(hit.id, A.id);
    ok(await B.c.rpc('add_friend', { p_user: A.id })); ok(await A.c.rpc('add_friend', { p_user: B.id }));
    assert.equal(ok(await A.c.rpc('my_friends'))[0].relation, 'friends');
    const top = ok(await B.c.rpc('leaderboard', { p_from: day })); assert.equal(top.find((r) => r.id === A.id).focus_s, 1800);
    const p = ok(await B.c.rpc('get_profile', { p_user: A.id })); assert.equal(p.sessions.length, 1); assert.equal(p.trips.length, 1);
  });
  await step('block hides both ways', async () => {
    ok(await A.c.rpc('block_user', { p_user: B.id }));
    assert.equal(ok(await B.c.rpc('search_users', { p_query: A.name })).length, 0);
    assert.equal(ok(await B.c.rpc('my_friends')).length, 0);
  });
  await step('routing function: real route, then cached, bad input refused', async () => {
    const pair = '-83.4822,42.3087;-83.7430,42.2808';
    const r1 = ok(await A.c.functions.invoke('route', { body: { pair } })); assert.ok(r1.duration > 900 && r1.distance > 20000);
    const t0 = Date.now(); const r2 = ok(await A.c.functions.invoke('route', { body: { pair } })); assert.equal(r2.geometry, r1.geometry);
    console.log(`   ${(r1.distance / 1609).toFixed(1)} mi, ${(r1.duration / 60).toFixed(1)} min, cached in ${Date.now() - t0} ms`);
    assert.ok((await A.c.functions.invoke('route', { body: { pair: 'nope' } })).error);
  });
} finally {
  for (const u of users) { const { error } = await u.c.rpc('delete_account'); if (error) console.error('could not delete', u.name, error.message); }
  if (!users.length) await email(false);
}
for (const u of users) assert.ok((await client().auth.signInWithPassword({ email: `nomad-test-${run}-${u.name[2]}@example.com`, password })).error, 'account survived deletion');
await email(false);
console.log('ok delete account\nlive test passed');
