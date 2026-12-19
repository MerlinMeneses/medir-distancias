-- Ejecuta este SQL en tu proyecto de Supabase cuando quieras activar
-- inicio de sesión y sincronización en la nube para Ruta GPS.

create table if not exists public.activities (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id text not null,
  started_at timestamptz not null,
  finished_at timestamptz not null,
  meters double precision not null default 0,
  total_seconds double precision not null default 0,
  times jsonb not null default '{"fast":0,"slow":0,"walk":0,"still":0}'::jsonb,
  speed_bins jsonb not null default '{}'::jsonb,
  no_signal_seconds double precision not null default 0,
  altitude_m double precision,
  latitude double precision,
  longitude double precision,
  place text not null check (char_length(place) between 1 and 160),
  route_points jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists activities_user_started_idx
  on public.activities (user_id, started_at desc);

alter table public.activities enable row level security;

create policy "Usuarios leen sus propias actividades"
  on public.activities for select
  using (auth.uid() = user_id);

create policy "Usuarios crean sus propias actividades"
  on public.activities for insert
  with check (auth.uid() = user_id);

create policy "Usuarios actualizan sus propias actividades"
  on public.activities for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Usuarios eliminan sus propias actividades"
  on public.activities for delete
  using (auth.uid() = user_id);
