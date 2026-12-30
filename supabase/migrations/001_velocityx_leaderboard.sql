-- VelocityX V2.0 — Global Leaderboard Schema (Supabase / PostgreSQL)
-- Ready to apply to a dedicated free-tier VelocityX Supabase project.
-- NOTE: Do NOT apply to unrelated projects (e.g., careerpilot-ai / CivicConnect).

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_uid uuid unique,
  driver_name text not null check (char_length(driver_name) between 1 and 24),
  level integer not null default 1 check (level >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.race_sessions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  track_id text not null,
  vehicle_id text not null,
  mode text not null,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 minutes')
);

create table if not exists public.race_results (
  id uuid primary key default gen_random_uuid(),
  session_id uuid unique references public.race_sessions(id) on delete set null,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  track_id text not null,
  vehicle_id text not null,
  vehicle_class text not null check (vehicle_class in ('D','C','B','A','S')),
  mode text not null,
  lap_time_ms integer not null check (lap_time_ms between 8000 and 900000),
  finish_time_ms integer not null check (finish_time_ms between 15000 and 1800000),
  drift_meters integer not null default 0 check (drift_meters >= 0 and drift_meters <= 50000),
  max_speed_kmh integer not null default 0 check (max_speed_kmh between 0 and 680),
  verified boolean not null default false,
  suspicious boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.track_records (
  track_id text not null,
  vehicle_class text not null,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  best_lap_ms integer not null,
  result_id uuid references public.race_results(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (track_id, vehicle_class)
);

create table if not exists public.leaderboard_entries (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  driver_name text not null,
  track_id text not null,
  vehicle_id text not null,
  vehicle_class text not null,
  lap_time_ms integer not null check (lap_time_ms between 8000 and 900000),
  finish_time_ms integer not null,
  drift_meters integer not null default 0,
  verified_scope text not null default 'community' check (verified_scope in ('community','verified')),
  submitted_at timestamptz not null default now(),
  unique (profile_id, track_id, vehicle_id, lap_time_ms)
);

create index if not exists idx_lb_track_lap on public.leaderboard_entries(track_id, lap_time_ms asc);
create index if not exists idx_lb_weekly on public.leaderboard_entries(submitted_at desc, lap_time_ms asc);

create table if not exists public.player_achievements (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id text not null,
  unlocked_at timestamptz not null default now(),
  primary key (profile_id, achievement_id)
);

create table if not exists public.replay_metadata (
  id uuid primary key default gen_random_uuid(),
  result_id uuid not null references public.race_results(id) on delete cascade,
  sample_count integer not null check (sample_count between 10 and 5000),
  duration_ms integer not null check (duration_ms > 0),
  storage_path text,
  created_at timestamptz not null default now()
);

-- Enable Row-Level Security on all tables
alter table public.profiles enable row level security;
alter table public.race_sessions enable row level security;
alter table public.race_results enable row level security;
alter table public.track_records enable row level security;
alter table public.leaderboard_entries enable row level security;
alter table public.player_achievements enable row level security;
alter table public.replay_metadata enable row level security;

-- Read-only public leaderboard & track records
create policy "Public read leaderboards" on public.leaderboard_entries for select using (true);
create policy "Public read track_records" on public.track_records for select using (true);
create policy "Public read profiles" on public.profiles for select using (true);

-- Authenticated players write only their own profile/session/results
create policy "Own profile insert" on public.profiles for insert with check (auth.uid() = auth_uid);
create policy "Own profile update" on public.profiles for update using (auth.uid() = auth_uid);
create policy "Own leaderboard submit" on public.leaderboard_entries for insert with check (
  exists (select 1 from public.profiles p where p.id = profile_id and p.auth_uid = auth.uid())
);
