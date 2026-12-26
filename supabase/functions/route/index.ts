// Cached driving routes. Each city pair is fetched from OSRM once, then served from Postgres.
import { createClient } from 'npm:@supabase/supabase-js@2';

const OSRM = Deno.env.get('OSRM_URL') ?? 'https://router.project-osrm.org';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { pair } = await req.json();
    // Exactly two "lng,lat" points at 4 decimals: this is not an open proxy.
    const m = /^(-?\d{1,3}\.\d{4}),(\d{1,2}\.\d{4});(-?\d{1,3}\.\d{4}),(\d{1,2}\.\d{4})$/.exec(pair ?? '');
    if (!m) return json({ error: 'bad_pair' }, 400);
    const [x1, y1, x2, y2] = m.slice(1).map(Number);
    if ([x1, x2].some((x) => x < -180 || x > -60) || [y1, y2].some((y) => y < 15 || y > 72)) return json({ error: 'out_of_area' }, 400);

    const hit = await db.from('route_cache').select('route').eq('key', pair).maybeSingle();
    if (hit.data) return json(hit.data.route);

    const r = await fetch(`${OSRM}/route/v1/driving/${pair}?overview=full&geometries=polyline&annotations=duration,distance`, {
      headers: { 'User-Agent': 'study-timer-route-cache/1.0' }, signal: AbortSignal.timeout(8000),
    });
    const route = (await r.json()).routes?.[0];
    if (!route) return json({ error: 'no_route' }, 404);
    const slim = { geometry: route.geometry, duration: route.duration, distance: route.distance,
      legs: route.legs.map((l: { annotation: { duration: number[]; distance: number[] } }) => ({ annotation: { duration: l.annotation.duration, distance: l.annotation.distance } })) };
    await db.from('route_cache').upsert({ key: pair, route: slim });
    return json(slim);
  } catch { return json({ error: 'upstream' }, 502); }
});
