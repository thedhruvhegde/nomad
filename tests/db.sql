\set ON_ERROR_STOP on
\pset pager off
-- Stand-ins for what Supabase provides.
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema extensions;
grant usage on schema auth, public to anon, authenticated, service_role;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.sub', true), '')::uuid $$;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
\i supabase/migrations/20261226000000_init.sql
create function public.fails(q text, want text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm not like '%' || want || '%' then raise exception 'wanted %, got %', want, sqlerrm; end if; return;
  end;
  raise exception 'expected failure (%): %', want, q;
end $$;
create function public.ok(b boolean, m text) returns void language plpgsql as $$ begin if b is not true then raise exception 'FAILED: %', m; end if; raise notice 'ok %', m; end $$;
insert into auth.users select ('00000000-0000-0000-0000-00000000000' || i)::uuid from generate_series(1, 4) i;
\set A '00000000-0000-0000-0000-000000000001'
\set B '00000000-0000-0000-0000-000000000002'
\set C '00000000-0000-0000-0000-000000000003'
set role authenticated;
set request.sub = :'B'; select save_profile('Bea', 'hi'), set_home(5);
set request.sub = :'C'; select save_profile('cy_1', '');
select fails($$select save_profile('bea', '')$$, 'username_taken'), fails($$select save_profile('no spaces', '')$$, 'invalid_profile');
set request.sub = :'A'; select save_profile('al1', 'bio'), set_home(1);
select fails($$select create_trip(gen_random_uuid(), 99, 2, 1800, 20000, '[[0,0],[1,1]]', now())$$, 'start_city_locked');
select fails($$select create_trip(gen_random_uuid(), 1, 2, 100, 20000, '[[0,0],[1,1]]', now())$$, 'check constraint');
select create_trip('10000000-0000-0000-0000-000000000001', 1, 2, 1800, 20000, '[[0,0],[1,1]]', now() - interval '3 hours');
select fails($$select create_trip(gen_random_uuid(), 2, 3, 1800, 20000, '[[0,0],[1,1]]', now())$$, 'start_city_locked');
select record_session('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', now() - interval '2 hours', now() - interval '100 minutes', current_date, 1000, 11000, array['Physics', 'chem', 'physics ']) from generate_series(1, 2);
select ok((select count(*) = 1 and max(tags) = array['physics', 'chem'] from sessions), 'session is idempotent; tags cleaned, order kept');
select ok((select driven_s = 1000 and arrived_at is null from trips), 'trip half driven');
select fails($$select record_session(gen_random_uuid(), null, now() - interval '110 minutes', now() - interval '90 minutes', current_date, 600, 0, '{}')$$, 'overlap');
select fails($$select record_session(gen_random_uuid(), null, now() - interval '10 minutes', now(), current_date, 3000, 0, '{}')$$, 'check constraint');
select fails($$select record_session(gen_random_uuid(), null, now(), now() + interval '1 hour', current_date, 3000, 0, '{}')$$, 'bad_time');
select record_session('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', now() - interval '60 minutes', now() - interval '30 minutes', current_date, 1500, 9000, array['bio']);
select ok((select driven_s = 1800 and arrived_at is not null from trips), 'arrival unlocks city');
select create_trip(gen_random_uuid(), 2, 3, 1800, 20000, '[[0,0],[1,1]]', now());
select set_home(77); select ok((select home_city = 1 from profiles), 'home fixed after first arrival');
select fails($$update profiles set bio = 'x'$$, 'permission denied'), fails($$insert into sessions select * from sessions$$, 'permission denied'), fails($$select * from friendships$$, 'permission denied');
select ok((select count(*) = 1 from profiles), 'only own row is visible');
select ok((select username = 'bea' and relation = 'none' from search_users('@BE')), 'search');
select ok(add_friend(:'B') = 'sent' and add_friend(:'B') = 'sent', 'request sent, repeat harmless');
select ok(not (get_profile(:'B') ? 'sessions'), 'pending request reveals nothing');
set request.sub = :'B';
select ok(get_profile(:'A') ->> 'relation' = 'received' and not (get_profile(:'A') ? 'home'), 'recipient sees request only');
select ok(add_friend(:'A') = 'friends', 'accept');
select ok(jsonb_array_length(get_profile(:'A') -> 'sessions') = 2 and jsonb_array_length(get_profile(:'A') -> 'trips') = 1, 'friend sees stats and map');
select ok((select username = 'al1' and focus_s = 2500 and meters = 20000 from leaderboard(date_trunc('week', current_date)::date) limit 1), 'leaderboard');
select ok((select days[extract(isodow from current_date)::int] = 2500 and cardinality(days) = 7 from leaderboard(date_trunc('week', current_date)::date) limit 1), 'daily cells');
set request.sub = :'C';
select ok((select count(*) = 1 from leaderboard(current_date)), 'stranger sees only self');
select ok(not (get_profile(:'A') ? 'sessions'), 'stranger blocked from stats');
set request.sub = :'A'; select report_user(:'B', 'spam'), block_user(:'B');
select ok(get_profile(:'B') is null and (select count(*) = 0 from search_users('bea')) and (select count(*) = 1 from my_blocks()), 'block hides');
set request.sub = :'B'; select fails(format('select add_friend(%L)', '00000000-0000-0000-0000-000000000001'), 'unavailable');
set request.sub = :'A'; select delete_account();
reset role; select ok((select count(*) = 0 from sessions) and (select count(*) = 3 from profiles), 'delete cascades');
set role anon; set request.sub = '';
select fails($$select search_users('be')$$, 'permission denied'), fails($$select * from profiles$$, 'permission denied');
set role authenticated; select fails($$select delete_account()$$, 'not_signed_in');
