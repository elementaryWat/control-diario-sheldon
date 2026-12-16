-- Control Diario — Gatito Gris
-- Ejecutar en Supabase → SQL Editor → New query → Run.

create table if not exists public.daily_logs (
  date        text primary key check (date ~ '^\d{4}-\d{2}-\d{2}$'),  -- 'YYYY-MM-DD'
  payload     jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  updated_by  text
);

-- Realtime necesita la fila completa en los UPDATE
alter table public.daily_logs replica identity full;

-- RLS: acceso público de lectura/escritura con la anon key (quien tenga el enlace).
alter table public.daily_logs enable row level security;

drop policy if exists "daily_logs public read"   on public.daily_logs;
drop policy if exists "daily_logs public insert" on public.daily_logs;
drop policy if exists "daily_logs public update" on public.daily_logs;

create policy "daily_logs public read"   on public.daily_logs for select to anon, authenticated using (true);
create policy "daily_logs public insert" on public.daily_logs for insert to anon, authenticated with check (true);
create policy "daily_logs public update" on public.daily_logs for update to anon, authenticated using (true) with check (true);
-- (sin política de DELETE: nadie puede borrar días desde la app)

-- Activar Realtime para la tabla
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'daily_logs'
  ) then
    alter publication supabase_realtime add table public.daily_logs;
  end if;
end $$;
