-- Railway PostgreSQL: el servidor crea esta tabla solo al arrancar.
-- Este archivo es solo de referencia (o para crearla a mano desde la pestaña "Data" de Railway).
create table if not exists daily_logs (
  date        text primary key check (date ~ '^\d{4}-\d{2}-\d{2}$'),  -- 'YYYY-MM-DD'
  payload     jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  updated_by  text
);
