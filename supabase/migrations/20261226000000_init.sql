-- Nomad schema. Clients can only read their own rows; every write and every
-- cross-user read goes through a security-definer function that checks auth.uid().
create extension if not exists btree_gist with schema extensions;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique check (username ~ '^[a-z0-9_]{3,20}$'),
  bio text not null default '' check (char_length(bio) <= 160),
  home_city integer,
  created_at timestamptz not null default now()
);

create table public.trips (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  from_city integer not null,
  to_city integer not null check (to_city <> from_city),
  duration_s integer not null check (duration_s between 60 and 360000),
  distance_m integer not null check (distance_m between 500 and 8000000),
  path jsonb not null check (jsonb_typeof(path) = 'array' and jsonb_array_length(path) between 2 and 6000),
  driven_s integer not null default 0,
  created_at timestamptz not null,
  arrived_at timestamptz,
  check (distance_m <= duration_s * 40)          -- about 90 mph average, tops
);
create index trips_user on public.trips (user_id, created_at);

create table public.sessions (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  trip_id uuid references public.trips (id) on delete set null,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  local_day date not null,
  focus_s integer not null check (focus_s between 60 and 57600),
  meters integer not null default 0 check (meters >= 0 and meters <= focus_s * 40),
  tags text[] not null default '{}' check (cardinality(tags) <= 3),
  check (ended_at > started_at),
  check (focus_s <= extract(epoch from ended_at - started_at) + 5),
  check (abs(local_day - (started_at at time zone 'utc')::date) <= 1),
  -- One person cannot run two sessions at once.
  constraint no_overlap exclude using gist (user_id with =, tstzrange(started_at, ended_at) with &&)
);
create index sessions_user_day on public.sessions (user_id, local_day);

create table public.friendships (
  a uuid not null references public.profiles (id) on delete cascade,
  b uuid not null references public.profiles (id) on delete cascade,
  requester uuid not null,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b),
  check (requester in (a, b))
);
create index friendships_b on public.friendships (b);

create table public.blocks (
  blocker uuid not null references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);
create index blocks_blocked on public.blocks (blocked);

create table public.reports (
  id bigint generated always as identity primary key,
  reporter uuid references public.profiles (id) on delete set null,
  reported uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz not null default now()
);

-- Written only by the `route` edge function (service role).
create table public.route_cache (
  key text primary key,
  route jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.sessions enable row level security;
alter table public.friendships enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.route_cache enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles, public.trips, public.sessions to authenticated;
grant select, insert, update on public.route_cache to service_role;
create policy own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy own on public.trips for select to authenticated using (user_id = (select auth.uid()));
create policy own on public.sessions for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- internals
create schema if not exists private;
revoke all on schema private from public;

create function private.new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.new_user();

create function private.me() returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return auth.uid();
end $$;

create function private.are_friends(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.friendships f where f.a = least(x, y) and f.b = greatest(x, y) and f.accepted)
$$;
create function private.is_blocked(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.blocks k where (k.blocker = x and k.blocked = y) or (k.blocker = y and k.blocked = x))
$$;
-- none | friends | sent | received
create function private.relation(me uuid, other uuid) returns text language sql stable set search_path = '' as $$
  select coalesce((select case when f.accepted then 'friends' when f.requester = me then 'sent' else 'received' end
    from public.friendships f where f.a = least(me, other) and f.b = greatest(me, other)), 'none')
$$;

-- ---------------------------------------------------------------- profile
create function public.save_profile(p_username text, p_bio text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set username = lower(trim(p_username)), bio = trim(p_bio) where id = private.me();
exception
  when unique_violation then raise exception 'username_taken';
  when check_violation then raise exception 'invalid_profile';
end $$;

-- Home can move until the first arrival; after that the map has history to protect.
create function public.set_home(p_city integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles p set home_city = p_city
  where p.id = private.me()
    and (p.home_city is null or not exists (select 1 from public.trips t where t.user_id = p.id and t.arrived_at is not null));
end $$;

create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.users where id = private.me();
end $$;

-- ---------------------------------------------------------------- driving
create function public.create_trip(p_id uuid, p_from integer, p_to integer, p_duration_s integer, p_distance_m integer, p_path jsonb, p_created_at timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  if exists (select 1 from public.trips where id = p_id and user_id = me) then return; end if;
  if not exists (select 1 from public.profiles where id = me and home_city = p_from)
     and not exists (select 1 from public.trips where user_id = me and to_city = p_from and arrived_at is not null) then
    raise exception 'start_city_locked';
  end if;
  insert into public.trips (id, user_id, from_city, to_city, duration_s, distance_m, path, created_at)
  values (p_id, me, p_from, p_to, p_duration_s, p_distance_m, p_path, least(p_created_at, now()));
end $$;

-- Idempotent on the client-generated id, so an offline queue can retry safely.
create function public.record_session(p_id uuid, p_trip uuid, p_started_at timestamptz, p_ended_at timestamptz, p_local_day date, p_focus_s integer, p_meters integer, p_tags text[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.me();
  clean text[];
begin
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  if exists (select 1 from public.sessions where id = p_id and user_id = me) then return; end if;
  if p_ended_at > now() + interval '2 minutes' or p_started_at < now() - interval '400 days' then raise exception 'bad_time'; end if;
  if p_trip is not null and not exists (select 1 from public.trips where id = p_trip and user_id = me) then raise exception 'unknown_trip'; end if;
  if (select coalesce(sum(focus_s), 0) from public.sessions where user_id = me and local_day = p_local_day) + p_focus_s > 57600 then raise exception 'day_full'; end if;
  select coalesce(array_agg(t order by first), '{}') into clean from (
    select left(lower(trim(x)), 24) as t, min(o) as first from unnest(p_tags) with ordinality u(x, o) where trim(x) <> '' group by 1) s;
  insert into public.sessions (id, user_id, trip_id, started_at, ended_at, local_day, focus_s, meters, tags)
  values (p_id, me, p_trip, p_started_at, p_ended_at, p_local_day, p_focus_s, p_meters, clean);
  update public.trips set
    driven_s = least(duration_s, driven_s + p_focus_s),
    arrived_at = case when arrived_at is null and driven_s + p_focus_s >= duration_s then p_ended_at else arrived_at end
  where id = p_trip;
exception when exclusion_violation then raise exception 'overlap';
end $$;

-- ---------------------------------------------------------------- friends
create function public.search_users(p_query text) returns table (id uuid, username text, bio text, relation text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.bio, private.relation(private.me(), p.id)
  from public.profiles p
  where char_length(trim(p_query)) >= 2
    and starts_with(p.username, lower(trim(both ' @' from p_query)))
    and p.id <> private.me()
    and not private.is_blocked(private.me(), p.id)
  order by p.username limit 20
$$;

create function public.add_friend(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  if p_user = me or private.is_blocked(me, p_user) or not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'unavailable';
  end if;
  if (select count(*) from public.friendships f where f.requester = me and not f.accepted) >= 100 then raise exception 'too_many_requests'; end if;
  insert into public.friendships (a, b, requester) values (least(me, p_user), greatest(me, p_user), me)
  -- They already asked: adding them back accepts.
  on conflict (a, b) do update set accepted = public.friendships.accepted or public.friendships.requester <> me;
  return private.relation(me, p_user);
end $$;

create function public.remove_friend(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friendships where a = least(private.me(), p_user) and b = greatest(private.me(), p_user)
$$;

create function public.my_friends() returns table (id uuid, username text, bio text, relation text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.bio, private.relation(private.me(), p.id)
  from public.friendships f join public.profiles p on p.id = case when f.a = private.me() then f.b else f.a end
  where private.me() in (f.a, f.b)
  order by f.accepted, p.username
$$;

create function public.block_user(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user = private.me() then raise exception 'unavailable'; end if;
  insert into public.blocks (blocker, blocked) values (private.me(), p_user) on conflict do nothing;
  perform public.remove_friend(p_user);
end $$;
create function public.unblock_user(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.blocks where blocker = private.me() and blocked = p_user
$$;
create function public.my_blocks() returns table (id uuid, username text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username from public.blocks k join public.profiles p on p.id = k.blocked where k.blocker = private.me() order by 2
$$;
create function public.report_user(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reports where reporter = private.me() and created_at > now() - interval '1 day') >= 20 then raise exception 'too_many_requests'; end if;
  insert into public.reports (reporter, reported, reason) values (private.me(), p_user, p_reason);
end $$;

-- You and your friends for the seven days starting p_from. days[1] is Monday.
create function public.leaderboard(p_from date) returns table (id uuid, username text, focus_s bigint, meters bigint, days integer[])
language sql stable security definer set search_path = '' as $$
  with people as (
    select private.me() as uid
    union
    select case when f.a = private.me() then f.b else f.a end from public.friendships f where private.me() in (f.a, f.b) and f.accepted
  ), daily as (
    select s.user_id, s.local_day, sum(s.focus_s) as f, sum(s.meters) as m
    from public.sessions s join people on uid = s.user_id
    where s.local_day >= p_from and s.local_day < p_from + 7 group by 1, 2
  )
  select p.id, p.username, coalesce(sum(d.f), 0)::bigint, coalesce(sum(d.m), 0)::bigint,
    array(select coalesce((select x.f from daily x where x.user_id = p.id and x.local_day = p_from + i), 0)::integer from generate_series(0, 6) i order by i)
  from people join public.profiles p on p.id = uid left join daily d on d.user_id = p.id
  group by p.id, p.username order by 3 desc, p.username
$$;

-- Friends see everything on the profile; anyone else sees the name, bio and friend count.
create function public.get_profile(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.me();
  out jsonb;
begin
  if private.is_blocked(me, p_user) then return null; end if;
  select jsonb_build_object('id', p.id, 'username', p.username, 'bio', p.bio, 'relation', private.relation(me, p.id),
    'friends', (select count(*) from public.friendships f where p.id in (f.a, f.b) and f.accepted))
    into out from public.profiles p where p.id = p_user;
  if out is null or not (me = p_user or private.are_friends(me, p_user)) then return out; end if;
  return out || jsonb_build_object(
    'home', (select home_city from public.profiles where id = p_user),
    'sessions', coalesce((select jsonb_agg(jsonb_build_object('startedAt', s.started_at, 'day', s.local_day, 'focusS', s.focus_s, 'meters', s.meters, 'tags', s.tags) order by s.started_at)
      from public.sessions s where s.user_id = p_user and s.local_day > current_date - 372), '[]'),
    'trips', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'from', t.from_city, 'to', t.to_city, 'path', t.path) order by t.arrived_at)
      from public.trips t where t.user_id = p_user and t.arrived_at is not null), '[]'));
end $$;

-- ---------------------------------------------------------------- grants
-- Supabase grants new functions to anon by default; take that back explicitly.
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.save_profile, public.set_home, public.delete_account, public.create_trip, public.record_session,
  public.search_users, public.add_friend, public.remove_friend, public.my_friends, public.block_user, public.unblock_user,
  public.my_blocks, public.report_user, public.leaderboard, public.get_profile
to authenticated;
