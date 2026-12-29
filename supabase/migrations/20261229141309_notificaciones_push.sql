-- Notificaciones push de cumpleaños y registros nuevos.
-- Las tres tablas son solo del servidor: sin políticas y sin permisos para anon/authenticated.

create table if not exists public.push_suscripciones (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- Llaves VAPID y secreto del envío diario. Sus valores se cargan al desplegar, no van en el repositorio.
create table if not exists public.notificaciones_config (
  clave text primary key,
  valor text not null
);

-- Un solo envío diario, aunque la tarea se ejecute dos veces.
create table if not exists public.notificaciones_enviadas (
  fecha date primary key,
  created_at timestamptz not null default now()
);

alter table public.push_suscripciones enable row level security;
alter table public.notificaciones_config enable row level security;
alter table public.notificaciones_enviadas enable row level security;
revoke all on public.push_suscripciones, public.notificaciones_config, public.notificaciones_enviadas from anon, authenticated;

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Todos los días a las 8:00 de la mañana en Colombia (13:00 UTC).
select cron.schedule('notificaciones-cumpleanos', '0 13 * * *', $$
  select net.http_post(
    url := 'https://conquistadores-pentecostales-3ra.vercel.app/api/cron/notificaciones',
    headers := jsonb_build_object('authorization', 'Bearer ' || (select valor from public.notificaciones_config where clave = 'cron_secreto')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
$$);
