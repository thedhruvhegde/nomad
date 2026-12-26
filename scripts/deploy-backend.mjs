// Creates the Nomad backend in an existing Supabase project through the Management API.
// Usage: SUPABASE_PROJECT_REF=abcd npm run deploy:backend
// SUPABASE_ACCESS_TOKEN may be a dummy when a proxy adds the real one.
import { readdirSync, readFileSync } from 'node:fs';
const ref = process.env.SUPABASE_PROJECT_REF;
if (!/^[a-z0-9]{20}$/.test(ref ?? '')) throw new Error('Set SUPABASE_PROJECT_REF to the 20-letter id in your project URL.');
const api = async (method, path, body) => {
  const form = body instanceof FormData;
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}${path}`, { method, body: form ? body : body && JSON.stringify(body),
    headers: { Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN ?? 'sbp_proxy'}`, ...(form ? {} : { 'Content-Type': 'application/json' }) } });
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
};
const sql = (query) => api('POST', '/database/query', { query });

await sql('create schema if not exists private; create table if not exists private.migrations (name text primary key)');
const done = new Set((await sql('select name from private.migrations')).map((r) => r.name));
for (const f of readdirSync('supabase/migrations').sort()) {
  if (done.has(f)) { console.log('already applied', f); continue; }
  await sql(`begin;\n${readFileSync(`supabase/migrations/${f}`, 'utf8')}\ninsert into private.migrations values ('${f}');\ncommit;`);
  console.log('applied', f);
}
const bundle = process.env.NOMAD_BUNDLE_ID ?? 'com.nomadstudy.app';
await api('PATCH', '/config/auth', { external_email_enabled: false, mailer_autoconfirm: true, password_min_length: 8, external_apple_enabled: true, external_apple_client_id: bundle });
console.log('auth: Sign in with Apple only');
const form = new FormData();
form.append('metadata', JSON.stringify({ name: 'route', entrypoint_path: 'index.ts', verify_jwt: true }));
form.append('file', new Blob([readFileSync('supabase/functions/route/index.ts')], { type: 'application/typescript' }), 'index.ts');
await api('POST', '/functions/deploy?slug=route', form);
console.log('function: route deployed');
const keys = await api('GET', '/api-keys');
console.log(`\nEXPO_PUBLIC_SUPABASE_URL=https://${ref}.supabase.co\nEXPO_PUBLIC_SUPABASE_ANON_KEY=${keys.find((k) => k.name === 'anon')?.api_key}`);
